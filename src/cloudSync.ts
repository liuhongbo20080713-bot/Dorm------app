import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AccountRecord, AppData } from './types';

export const APP_VERSION = '1.9.0';

const CLOUD_CONFIG_KEY = 'dorm_cloud_config_v1';
const TABLE_NAME = 'dorm_state';
const KEY_APP_DATA = 'app_data';
const KEY_ACCOUNTS = 'accounts_vault';

export interface CloudConfig {
  url: string;
  anonKey: string;
  source: 'env' | 'local' | 'none';
}

export function getCloudConfig(): CloudConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey, source: 'env' };
  }

  try {
    const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { url?: string; anonKey?: string };
      if (parsed.url?.trim() && parsed.anonKey?.trim()) {
        return {
          url: parsed.url.trim(),
          anonKey: parsed.anonKey.trim(),
          source: 'local',
        };
      }
    }
  } catch {
    // ignore
  }
  return { url: '', anonKey: '', source: 'none' };
}

export function saveLocalCloudConfig(url: string, anonKey: string): void {
  localStorage.setItem(
    CLOUD_CONFIG_KEY,
    JSON.stringify({ url: url.trim(), anonKey: anonKey.trim() }),
  );
  cachedClient = null;
  cachedSignature = '';
}

export function clearLocalCloudConfig(): void {
  localStorage.removeItem(CLOUD_CONFIG_KEY);
  cachedClient = null;
  cachedSignature = '';
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

function getClient(): SupabaseClient | null {
  const cfg = getCloudConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  const sig = `${cfg.url}|${cfg.anonKey}`;
  if (cachedClient && cachedSignature === sig) {
    return cachedClient;
  }
  cachedClient = createClient(cfg.url, cfg.anonKey);
  cachedSignature = sig;
  return cachedClient;
}

export function isCloudEnabled(): boolean {
  const cfg = getCloudConfig();
  return Boolean(cfg.url && cfg.anonKey);
}

export async function fetchCloudSnapshot(): Promise<{
  ok: boolean;
  appData: AppData | null;
  accounts: AccountRecord[] | null;
  error?: string;
}> {
  const client = getClient();
  if (!client) {
    return { ok: false, appData: null, accounts: null, error: '未配置云端连接' };
  }

  try {
    const { data, error } = await client
      .from(TABLE_NAME)
      .select('key, value')
      .in('key', [KEY_APP_DATA, KEY_ACCOUNTS]);

    if (error) {
      return { ok: false, appData: null, accounts: null, error: error.message };
    }

    let appData: AppData | null = null;
    let accounts: AccountRecord[] | null = null;
    for (const row of data ?? []) {
      if (row.key === KEY_APP_DATA && row.value) {
        appData = row.value as AppData;
      }
      if (row.key === KEY_ACCOUNTS && Array.isArray(row.value)) {
        accounts = row.value as AccountRecord[];
      }
    }
    return { ok: true, appData, accounts };
  } catch (err) {
    return {
      ok: false,
      appData: null,
      accounts: null,
      error: err instanceof Error ? err.message : '网络请求失败',
    };
  }
}

export async function pushCloudAppData(appData: AppData): Promise<boolean> {
  const client = getClient();
  if (!client) return false;
  try {
    const { error } = await client.from(TABLE_NAME).upsert(
      {
        key: KEY_APP_DATA,
        value: appData,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key' },
    );
    return !error;
  } catch {
    return false;
  }
}

export async function pushCloudAccounts(accounts: AccountRecord[]): Promise<boolean> {
  const client = getClient();
  if (!client) return false;
  try {
    const { error } = await client.from(TABLE_NAME).upsert(
      {
        key: KEY_ACCOUNTS,
        value: accounts,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key' },
    );
    return !error;
  } catch {
    return false;
  }
}

export function subscribeCloudUpdates(handlers: {
  onAppData: (data: AppData) => void;
  onAccounts: (accounts: AccountRecord[]) => void;
}): () => void {
  const client = getClient();
  if (!client) return () => {};

  const channel = client
    .channel('dorm_state_realtime')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: TABLE_NAME },
      (payload) => {
        const record = payload.new as { key?: string; value?: unknown } | null;
        if (!record?.key || !record.value) return;
        if (record.key === KEY_APP_DATA) {
          handlers.onAppData(record.value as AppData);
        } else if (record.key === KEY_ACCOUNTS && Array.isArray(record.value)) {
          handlers.onAccounts(record.value as AccountRecord[]);
        }
      },
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export async function checkRemoteVersion(): Promise<{
  hasUpdate: boolean;
  latestVersion: string;
  notes?: string;
}> {
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) {
      return { hasUpdate: false, latestVersion: APP_VERSION };
    }
    const info = (await res.json()) as { version?: string; notes?: string };
    const latest = info.version ?? APP_VERSION;
    return {
      hasUpdate: latest !== APP_VERSION,
      latestVersion: latest,
      notes: info.notes,
    };
  } catch {
    return { hasUpdate: false, latestVersion: APP_VERSION };
  }
}

export async function clearCachesAndReload(targetVersion: string): Promise<void> {
  try {
    sessionStorage.setItem('dorm_auto_updated_to', targetVersion);
  } catch {
    // ignore
  }
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
  } catch {
    // ignore
  }
  window.location.reload();
}

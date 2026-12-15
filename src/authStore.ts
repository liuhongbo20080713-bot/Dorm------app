import { AccountRecord } from './types';

/**
 * 集中式账号密码存储仓库
 * 所有成员的账号密码统一储存在同一个键 (dorm_accounts_vault_v1) 下，
 * 后续接入云端数据库时只需替换此文件中的读写逻辑即可。
 */
const ACCOUNTS_VAULT_KEY = 'dorm_accounts_vault_v1';
const SESSION_KEY = 'dorm_current_session_v1';

export const DEFAULT_ACCOUNTS: AccountRecord[] = [
  { roommateId: 'r1', username: 'bo', password: '123456' },
  { roommateId: 'r2', username: 'ze', password: '123456' },
  { roommateId: 'r3', username: 'xuan', password: '123456' },
  { roommateId: 'r4', username: 'lin', password: '123456' },
];

export function loadAccountsVault(): AccountRecord[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_VAULT_KEY);
    if (!raw) {
      localStorage.setItem(ACCOUNTS_VAULT_KEY, JSON.stringify(DEFAULT_ACCOUNTS));
      return DEFAULT_ACCOUNTS;
    }
    const parsed = JSON.parse(raw) as AccountRecord[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_ACCOUNTS;
    }
    return parsed;
  } catch {
    return DEFAULT_ACCOUNTS;
  }
}

export function saveAccountsVault(accounts: AccountRecord[]): void {
  try {
    localStorage.setItem(ACCOUNTS_VAULT_KEY, JSON.stringify(accounts));
  } catch {
    // ignore
  }
}

export function resetAccountsVault(): AccountRecord[] {
  saveAccountsVault(DEFAULT_ACCOUNTS);
  return DEFAULT_ACCOUNTS;
}

export function verifyLogin(
  username: string,
  password: string,
): { ok: true; account: AccountRecord } | { ok: false; error: string } {
  const accounts = loadAccountsVault();
  const trimmedUser = username.trim();
  const found = accounts.find((a) => a.username === trimmedUser);
  if (!found) {
    return { ok: false, error: '账号不存在，请检查输入' };
  }
  if (found.password !== password) {
    return { ok: false, error: '密码不正确，请重试' };
  }
  return { ok: true, account: found };
}

export function updateMyCredentials(
  roommateId: string,
  newUsername: string,
  newPassword: string,
): { ok: true; accounts: AccountRecord[] } | { ok: false; error: string } {
  const trimmedUser = newUsername.trim();
  if (!trimmedUser) {
    return { ok: false, error: '账号不能为空' };
  }
  if (trimmedUser.length < 2) {
    return { ok: false, error: '账号长度至少为 2 位' };
  }
  if (!newPassword || newPassword.length < 4) {
    return { ok: false, error: '密码长度至少为 4 位' };
  }

  const accounts = loadAccountsVault();
  const duplicate = accounts.find(
    (a) => a.username === trimmedUser && a.roommateId !== roommateId,
  );
  if (duplicate) {
    return { ok: false, error: '该账号已被其他室友使用，请换一个' };
  }

  const updated = accounts.map((a) =>
    a.roommateId === roommateId
      ? { ...a, username: trimmedUser, password: newPassword }
      : a,
  );
  saveAccountsVault(updated);
  return { ok: true, accounts: updated };
}

export function getSavedSessionRoommateId(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function saveSessionRoommateId(roommateId: string | null): void {
  try {
    if (roommateId) {
      localStorage.setItem(SESSION_KEY, roommateId);
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

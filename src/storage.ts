import { AppData, WishItem } from './types';
import { DEFAULT_DATA } from './defaultData';

const STORAGE_KEY = 'dorm_app_data_v1';

function normalizeWish(raw: Partial<WishItem>, fallbackCreatorId: string): WishItem {
  return {
    id: raw.id ?? `wish-${Date.now()}`,
    type: raw.type ?? 'wish',
    title: raw.title ?? '未命名活动',
    note: raw.note ?? '',
    plannedDate: raw.plannedDate,
    plannedTime: raw.plannedTime,
    location: raw.location,
    creatorId: raw.creatorId ?? fallbackCreatorId,
    invitedIds: Array.isArray(raw.invitedIds)
      ? raw.invitedIds
      : Array.isArray(raw.supporters)
        ? raw.supporters
        : [],
    responses: raw.responses && typeof raw.responses === 'object' ? raw.responses : {},
    supporters: Array.isArray(raw.supporters) ? raw.supporters : [],
    done: Boolean(raw.done),
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
  };
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DATA;
    const parsed = JSON.parse(raw) as Partial<AppData>;
    const roommates =
      Array.isArray(parsed.roommates) && parsed.roommates.length > 0
        ? parsed.roommates
        : DEFAULT_DATA.roommates;
    const fallbackCreator = roommates[0]?.id ?? 'r1';

    return {
      settings: {
        dormName: parsed.settings?.dormName ?? DEFAULT_DATA.settings.dormName,
        slogan: parsed.settings?.slogan ?? DEFAULT_DATA.settings.slogan,
        weeklyProposalLimit:
          typeof parsed.settings?.weeklyProposalLimit === 'number' &&
          parsed.settings.weeklyProposalLimit >= 1
            ? parsed.settings.weeklyProposalLimit
            : DEFAULT_DATA.settings.weeklyProposalLimit,
        adminIds:
          Array.isArray(parsed.settings?.adminIds) && parsed.settings.adminIds.length > 0
            ? parsed.settings.adminIds
            : ['r1'],
        pushplusToken: parsed.settings?.pushplusToken ?? '',
        pushplusTopic: parsed.settings?.pushplusTopic ?? '',
        ntfyTopic: parsed.settings?.ntfyTopic ?? '',
      },
      roommates,
      activities: Array.isArray(parsed.activities)
        ? parsed.activities
        : DEFAULT_DATA.activities,
      wishes: Array.isArray(parsed.wishes)
        ? parsed.wishes.map((w) => normalizeWish(w, fallbackCreator))
        : DEFAULT_DATA.wishes,
      courses: Array.isArray(parsed.courses) ? parsed.courses : DEFAULT_DATA.courses,
    };
  } catch {
    return DEFAULT_DATA;
  }
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function resetAppData(): AppData {
  localStorage.removeItem(STORAGE_KEY);
  return DEFAULT_DATA;
}

export function exportAppDataJson(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `宿舍小窝备份_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

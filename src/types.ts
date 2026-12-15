export interface Roommate {
  id: string;
  name: string;
  avatar: string;
  color: string;
  role: string;
}

export interface AccountRecord {
  roommateId: string;
  username: string;
  password: string;
}

export type ActivityCategory = '聚餐' | '出游' | '开黑' | '夜谈' | '运动' | '其他';

export interface ActivityComment {
  id: string;
  authorId: string;
  text: string;
  createdAt: number;
}

export interface ActivityLog {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  location: string;
  category: ActivityCategory;
  content: string;
  participants: string[]; // roommate ids
  creatorId?: string; // 活动发起人 roommateId
  comments?: ActivityComment[];
  createdAt: number;
}

export type WishType = 'upcoming' | 'wish';
export type ProposalResponse = 'accepted' | 'neutral' | 'declined' | 'pending';

export interface WishItem {
  id: string;
  type: WishType;
  title: string;
  note: string;
  plannedDate?: string; // YYYY-MM-DD
  plannedTime?: string;
  location?: string;
  creatorId: string; // 提出者 roommateId
  invitedIds: string[]; // 提出者勾选的参与人
  responses: Record<string, ProposalResponse>; // 全体成员各自是否同意
  supporters: string[]; // 愿望清单投票想去的人
  comments?: ActivityComment[];
  done: boolean;
  createdAt: number;
}

export interface CourseItem {
  id: string;
  roommateId: string;
  date?: string; // YYYY-MM-DD；有日期则只在该日期显示，不填则每周固定重复
  day: number; // 1 (周一) - 7 (周日)
  slot: number; // 1 - 5 (5大节)
  name: string;
  location: string;
}

export interface DormSettings {
  dormName: string;
  slogan: string;
  weeklyProposalLimit: number; // 每人每周限定发起活动预告次数
  adminIds?: string[]; // 管理员 roommateId 列表
  pushplusToken?: string; // PushPlus 微信推送 Token
  pushplusTopic?: string; // PushPlus 一对多群组编码（不填则发给自己，填了群发四位室友）
  ntfyTopic?: string; // 备用 ntfy 频道
}

export interface AppData {
  settings: DormSettings;
  roommates: Roommate[];
  activities: ActivityLog[];
  wishes: WishItem[];
  courses: CourseItem[];
}

export type TabKey = 'diary' | 'wish' | 'schedule' | 'dorm';

export const ACTIVITY_CATEGORIES: ActivityCategory[] = [
  '聚餐',
  '出游',
  '开黑',
  '夜谈',
  '运动',
  '其他',
];

export const DAYS_LABEL = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

export const TIME_SLOTS = [
  { id: 1, label: '1-2节', range: '08:30' },
  { id: 2, label: '3-4节', range: '10:30' },
  { id: 3, label: '5-6节', range: '14:00' },
  { id: 4, label: '7-8节', range: '16:00' },
  { id: 5, label: '9-10节', range: '18:30' },
];

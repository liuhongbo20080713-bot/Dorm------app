import { AppData } from './types';

function formatOffsetDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DEFAULT_DATA: AppData = {
  settings: {
    dormName: '408 快乐小窝',
    slogan: '四个人，一起把大学过成电影',
    weeklyProposalLimit: 2,
    adminIds: ['r1'],
  },
  roommates: [
    { id: 'r1', name: '阿博', avatar: '🦊', color: '#ff7a59', role: '舍长' },
    { id: 'r2', name: '小泽', avatar: '🐻', color: '#4f8cff', role: '美食雷达' },
    { id: 'r3', name: '阿轩', avatar: '🐱', color: '#1fb5a3', role: '氛围担当' },
    { id: 'r4', name: '老林', avatar: '🐼', color: '#8b6eff', role: '夜聊发起人' },
  ],
  activities: [
    {
      id: 'act-1',
      title: '考完试校门口铜锅涮肉局',
      date: formatOffsetDate(-2),
      time: '18:30',
      location: '南门老北京涮肉',
      category: '聚餐',
      content:
        '终于考完高数！四个人点了一桌子羊肉卷和麻酱烧饼，边吃边吐槽卷子最后一题，回去路上还顺手买了四杯冰杨梅。',
      participants: ['r1', 'r2', 'r3', 'r4'],
      creatorId: 'r1',
      createdAt: Date.now() - 172800000,
    },
    {
      id: 'act-2',
      title: '操场夜跑 + 吹风卧谈',
      date: formatOffsetDate(-5),
      time: '21:15',
      location: '东区田径场',
      category: '运动',
      content:
        '本来约好跑 5 公里，结果跑了 3 圈就坐在草坪上听歌聊天了，晚风超级舒服。老林被临时拉去开社团会没赶上。',
      participants: ['r1', 'r2', 'r3'],
      creatorId: 'r2',
      createdAt: Date.now() - 432000000,
    },
    {
      id: 'act-3',
      title: '宿舍熄灯前五排翻盘局',
      date: formatOffsetDate(-8),
      time: '22:00',
      location: '408 宿舍',
      category: '开黑',
      content:
        '前期逆风 8000 经济，结果阿轩一波神级开团直接翻盘，全宿舍差点喊破音，还好没吵到隔壁。',
      participants: ['r1', 'r2', 'r3', 'r4'],
      creatorId: 'r3',
      createdAt: Date.now() - 691200000,
    },
  ],
  wishes: [
    {
      id: 'wish-1',
      type: 'upcoming',
      title: '周末一起去拍秋日银杏合照',
      note: '提前充好相机电，下午三点半光线最好，拍完顺路去吃烧烤！',
      plannedDate: formatOffsetDate(3),
      plannedTime: '15:30',
      location: '银杏大道',
      creatorId: 'r2',
      invitedIds: ['r1', 'r2', 'r3', 'r4'],
      responses: {
        r1: 'pending',
        r2: 'accepted',
        r3: 'accepted',
        r4: 'pending',
      },
      supporters: ['r1', 'r2', 'r3', 'r4'],
      done: false,
      createdAt: Date.now() - 86400000,
    },
    {
      id: 'wish-2',
      type: 'upcoming',
      title: '宿舍投影仪电影之夜',
      note: '买好薯片和可乐，大家看下周六晚上方便不？',
      plannedDate: formatOffsetDate(5),
      plannedTime: '20:30',
      location: '408 宿舍',
      creatorId: 'r3',
      invitedIds: ['r1', 'r3', 'r4'],
      responses: {
        r1: 'pending',
        r2: 'declined',
        r3: 'accepted',
        r4: 'accepted',
      },
      supporters: ['r1', 'r3', 'r4'],
      done: false,
      createdAt: Date.now() - 40000000,
    },
    {
      id: 'wish-3',
      type: 'wish',
      title: '坐最早一班车去看一次日出',
      note: '一直说要去但没人起得来，找个放假前夜通宵冲一次！',
      creatorId: 'r1',
      invitedIds: ['r1', 'r2', 'r3', 'r4'],
      responses: {},
      supporters: ['r1', 'r2', 'r4'],
      done: false,
      createdAt: Date.now() - 200000000,
    },
    {
      id: 'wish-4',
      type: 'wish',
      title: '全宿舍一起去密室逃脱',
      note: '选个微恐或者烧脑本，看看谁先被吓到躲最后面。',
      creatorId: 'r4',
      invitedIds: ['r1', 'r2', 'r3', 'r4'],
      responses: {},
      supporters: ['r2', 'r3'],
      done: false,
      createdAt: Date.now() - 120000000,
    },
  ],
  courses: [
    { id: 'c1', roommateId: 'r1', day: 1, slot: 1, name: '高等数学', location: '一教 204' },
    { id: 'c2', roommateId: 'r2', day: 1, slot: 1, name: '高等数学', location: '一教 204' },
    { id: 'c3', roommateId: 'r3', day: 1, slot: 2, name: '大学英语', location: '外语楼 301' },
    { id: 'c4', roommateId: 'r4', day: 1, slot: 3, name: 'C语言实验', location: '实验楼 B202' },
    { id: 'c5', roommateId: 'r1', day: 2, slot: 2, name: '线性代数', location: '二教 108' },
    { id: 'c6', roommateId: 'r2', day: 2, slot: 2, name: '线性代数', location: '二教 108' },
    { id: 'c7', roommateId: 'r3', day: 2, slot: 2, name: '数据结构', location: '信息楼 405' },
    { id: 'c8', roommateId: 'r4', day: 2, slot: 2, name: '数据结构', location: '信息楼 405' },
    { id: 'c9', roommateId: 'r1', day: 3, slot: 1, name: '大学物理', location: '理学院 101' },
    { id: 'c10', roommateId: 'r3', day: 3, slot: 4, name: '体育（羽毛球）', location: '体育馆' },
    { id: 'c11', roommateId: 'r2', day: 4, slot: 3, name: '近代史纲要', location: '阶梯教室 3' },
    { id: 'c12', roommateId: 'r4', day: 4, slot: 3, name: '近代史纲要', location: '阶梯教室 3' },
    { id: 'c13', roommateId: 'r1', day: 5, slot: 1, name: 'C语言程序设计', location: '一教 305' },
    { id: 'c14', roommateId: 'r2', day: 5, slot: 1, name: 'C语言程序设计', location: '一教 305' },
    { id: 'c15', roommateId: 'r3', day: 5, slot: 1, name: '概率论', location: '二教 210' },
  ],
};

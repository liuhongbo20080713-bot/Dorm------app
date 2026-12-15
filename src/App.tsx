import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BookHeart, CalendarDays, Cloud, CloudOff, Home, Send, Sparkles, X } from 'lucide-react';
import {
  AccountRecord,
  ActivityLog,
  AppData,
  CourseItem,
  DormSettings,
  ProposalResponse,
  Roommate,
  TabKey,
  WishItem,
} from './types';
import { loadAppData, resetAppData, saveAppData } from './storage';
import {
  getSavedSessionRoommateId,
  loadAccountsVault,
  resetAccountsVault,
  saveAccountsVault,
  saveSessionRoommateId,
} from './authStore';
import {
  APP_VERSION,
  checkRemoteVersion,
  clearCachesAndReload,
  fetchCloudSnapshot,
  isCloudEnabled,
  pushCloudAccounts,
  pushCloudAppData,
  subscribeCloudUpdates,
} from './cloudSync';
import { isWechatPushConfigured, sendWechatPushNotification } from './notify';
import { LoginScreen } from './components/LoginScreen';
import { DiaryTab } from './components/DiaryTab';
import { WishTab, getStartOfThisWeekMs } from './components/WishTab';
import { ScheduleTab } from './components/ScheduleTab';
import { DormTab } from './components/DormTab';

export type CloudStatus = 'offline' | 'syncing' | 'connected' | 'error';

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [accounts, setAccounts] = useState<AccountRecord[]>(() => loadAccountsVault());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    getSavedSessionRoommateId(),
  );

  const [cloudStatus, setCloudStatus] = useState<CloudStatus>(() =>
    isCloudEnabled() ? 'syncing' : 'offline',
  );
  const [cloudVersionSeed, setCloudVersionSeed] = useState(0);
  const [updateBanner, setUpdateBanner] = useState<{ version: string; notes?: string } | null>(
    null,
  );

  const [tab, setTab] = useState<TabKey>('diary');
  const [toast, setToast] = useState<string | null>(null);
  const [notifyModalOpen, setNotifyModalOpen] = useState(false);
  const [quickMsg, setQuickMsg] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const isApplyingRemoteRef = useRef(false);
  const hasHydratedCloudRef = useRef(false);

  const [draftFromWish, setDraftFromWish] = useState<{
    title: string;
    location: string;
    content: string;
    participants: string[];
  } | null>(null);

  const [prefillUpcoming, setPrefillUpcoming] = useState<{ plannedTime: string } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  // 自动检查更新并在发现新版本时自动清缓存更新
  useEffect(() => {
    let updating = false;

    const runAutoCheck = async () => {
      if (updating) return;
      const res = await checkRemoteVersion();
      if (!res.hasUpdate) return;

      let alreadyTried = '';
      try {
        alreadyTried = sessionStorage.getItem('dorm_auto_updated_to') || '';
      } catch {
        // ignore
      }

      if (alreadyTried === res.latestVersion) {
        // 防止极端缓存情况下无限刷新，仅展示手动更新横幅兜底
        setUpdateBanner({ version: res.latestVersion, notes: res.notes });
        return;
      }

      updating = true;
      showToast(`🚀 发现新版本 v${res.latestVersion}，正在自动更新...`);
      window.setTimeout(() => {
        void clearCachesAndReload(res.latestVersion);
      }, 900);
    };

    void runAutoCheck();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runAutoCheck();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    const intervalId = window.setInterval(() => {
      void runAutoCheck();
    }, 5 * 60 * 1000);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(intervalId);
    };
  }, [showToast]);

  // 云端拉取 + 开启实时订阅
  const syncFromCloud = useCallback(
    async (notify = false) => {
      if (!isCloudEnabled()) {
        setCloudStatus('offline');
        return;
      }
      setCloudStatus('syncing');
      const snap = await fetchCloudSnapshot();
      if (!snap.ok) {
        setCloudStatus('error');
        if (notify) showToast(`云端连接失败：${snap.error ?? '请检查配置'}`);
        return;
      }

      isApplyingRemoteRef.current = true;
      if (snap.appData) {
        setData(snap.appData);
        saveAppData(snap.appData);
      } else {
        // 云端尚未初始化，上传当前本地数据
        await pushCloudAppData(loadAppData());
      }

      if (snap.accounts && snap.accounts.length > 0) {
        setAccounts(snap.accounts);
        saveAccountsVault(snap.accounts);
      } else {
        await pushCloudAccounts(loadAccountsVault());
      }

      window.setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 60);

      hasHydratedCloudRef.current = true;
      setCloudStatus('connected');
      if (notify) showToast('已与云端同步最新数据 ☁️');
    },
    [showToast],
  );

  useEffect(() => {
    hasHydratedCloudRef.current = false;
    if (!isCloudEnabled()) {
      setCloudStatus('offline');
      return;
    }

    void syncFromCloud(false);

    const unsubscribe = subscribeCloudUpdates({
      onAppData: (remoteData) => {
        isApplyingRemoteRef.current = true;
        setData(remoteData);
        saveAppData(remoteData);
        window.setTimeout(() => {
          isApplyingRemoteRef.current = false;
        }, 60);
      },
      onAccounts: (remoteAccounts) => {
        isApplyingRemoteRef.current = true;
        setAccounts(remoteAccounts);
        saveAccountsVault(remoteAccounts);
        window.setTimeout(() => {
          isApplyingRemoteRef.current = false;
        }, 60);
      },
    });

    const handleSendQuickNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMsg.trim()) return;
    if (!isWechatPushConfigured(data.settings)) {
      showToast('请先在「我的宿舍 → 微信消息提醒」填好 PushPlus Token');
      setNotifyModalOpen(false);
      setTab('dorm');
      return;
    }
    setSendingMsg(true);
    const res = await sendWechatPushNotification({
      token: data.settings.pushplusToken,
      topic: data.settings.pushplusTopic,
      title: `📢 ${currentUser?.name ?? '室友'} 发来宿舍消息`,
      message: quickMsg.trim(),
    });
    setSendingMsg(false);
    if (res.ok) {
      setQuickMsg('');
      setNotifyModalOpen(false);
      showToast('已推送到全宿舍微信消息 💬');
    } else {
      showToast(`发送失败：${res.error ?? '请检查 Token 或网络'}`);
    }
  };

  return () => {
      unsubscribe();
    };
  }, [cloudVersionSeed, syncFromCloud]);

  // 本地保存 + 自动推送云端
  useEffect(() => {
    saveAppData(data);
    if (isCloudEnabled() && hasHydratedCloudRef.current && !isApplyingRemoteRef.current) {
      void pushCloudAppData(data);
    }
  }, [data]);

  const currentUser = useMemo(
    () => data.roommates.find((r) => r.id === currentUserId) ?? null,
    [data.roommates, currentUserId],
  );

  const currentAccount = useMemo(
    () => accounts.find((a) => a.roommateId === currentUserId) ?? null,
    [accounts, currentUserId],
  );

  const weeklyUsed = useMemo(() => {
    if (!currentUserId) return 0;
    const weekStart = getStartOfThisWeekMs();
    return data.wishes.filter(
      (w) =>
        w.type === 'upcoming' &&
        w.creatorId === currentUserId &&
        w.createdAt >= weekStart,
    ).length;
  }, [data.wishes, currentUserId]);

  const isAdmin = useMemo(() => {
    if (!currentUser) return false;
    const admins =
      Array.isArray(data.settings.adminIds) && data.settings.adminIds.length > 0
        ? data.settings.adminIds
        : ['r1'];
    return admins.includes(currentUser.id);
  }, [data.settings.adminIds, currentUser]);

  const handleLoginSuccess = (roommateId: string) => {
    setCurrentUserId(roommateId);
    saveSessionRoommateId(roommateId);
    const rm = data.roommates.find((r) => r.id === roommateId);
    showToast(`欢迎回来，${rm?.name ?? '室友'} 👋`);
  };

  const handleLogout = () => {
    setCurrentUserId(null);
    saveSessionRoommateId(null);
    setTab('diary');
  };

  // 未登录时进入登录页
  if (!currentUser || !currentAccount) {
    const handleSendQuickNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMsg.trim()) return;
    if (!isWechatPushConfigured(data.settings)) {
      showToast('请先在「我的宿舍 → 微信消息提醒」填好 PushPlus Token');
      setNotifyModalOpen(false);
      setTab('dorm');
      return;
    }
    setSendingMsg(true);
    const res = await sendWechatPushNotification({
      token: data.settings.pushplusToken,
      topic: data.settings.pushplusTopic,
      title: `📢 ${currentUser?.name ?? '室友'} 发来宿舍消息`,
      message: quickMsg.trim(),
    });
    setSendingMsg(false);
    if (res.ok) {
      setQuickMsg('');
      setNotifyModalOpen(false);
      showToast('已推送到全宿舍微信消息 💬');
    } else {
      showToast(`发送失败：${res.error ?? '请检查 Token 或网络'}`);
    }
  };

  return (
      <LoginScreen
        dormName={data.settings.dormName}
        slogan={data.settings.slogan}
        roommates={data.roommates}
        accounts={accounts}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  const handleAddActivity = (item: Omit<ActivityLog, 'id' | 'createdAt'>) => {
    const newItem: ActivityLog = {
      ...item,
      id: `act-${Date.now()}`,
      createdAt: Date.now(),
    };
    setData((prev) => ({ ...prev, activities: [newItem, ...prev.activities] }));
    showToast('活动日记已保存 🎉');
  };

  const handleUpdateActivity = (id: string, item: Omit<ActivityLog, 'id' | 'createdAt'>) => {
    const target = data.activities.find((a) => a.id === id);
    if (!target || (!isAdmin && target.creatorId !== currentUser.id)) {
      showToast('仅活动发起人本人或管理员可更改');
      return;
    }
    setData((prev) => ({
      ...prev,
      activities: prev.activities.map((a) => (a.id === id ? { ...a, ...item } : a)),
    }));
    showToast('修改已保存 ✨');
  };

  const handleDeleteActivity = (id: string) => {
    const target = data.activities.find((a) => a.id === id);
    if (!target || (!isAdmin && target.creatorId !== currentUser.id)) {
      showToast('仅活动发起人本人或管理员可删除');
      return;
    }
    if (!window.confirm('确定要删除这条活动日记吗？')) return;
    setData((prev) => ({
      ...prev,
      activities: prev.activities.filter((a) => a.id !== id),
    }));
    showToast('已删除日记');
  };

  const handleToggleParticipant = (activityId: string, roommateId: string) => {
    setData((prev) => ({
      ...prev,
      activities: prev.activities.map((act) => {
        if (act.id !== activityId) return act;
        const exists = act.participants.includes(roommateId);
        return {
          ...act,
          participants: exists
            ? act.participants.filter((id) => id !== roommateId)
            : [...act.participants, roommateId],
        };
      }),
    }));
  };

  const handleAddActivityComment = (activityId: string, text: string) => {
    const newComment = {
      id: `cmt-${Date.now()}`,
      authorId: currentUser.id,
      text,
      createdAt: Date.now(),
    };
    setData((prev) => ({
      ...prev,
      activities: prev.activities.map((act) =>
        act.id === activityId
          ? { ...act, comments: [...(act.comments ?? []), newComment] }
          : act,
      ),
    }));
  };

  const handleDeleteActivityComment = (activityId: string, commentId: string) => {
    setData((prev) => ({
      ...prev,
      activities: prev.activities.map((act) => {
        if (act.id !== activityId) return act;
        const target = (act.comments ?? []).find((c) => c.id === commentId);
        if (!target || (!isAdmin && target.authorId !== currentUser.id)) return act;
        return {
          ...act,
          comments: (act.comments ?? []).filter((c) => c.id !== commentId),
        };
      }),
    }));
  };

  const handleAddWish = (item: Omit<WishItem, 'id' | 'createdAt' | 'done'>) => {
    if (item.type === 'upcoming' && weeklyUsed >= data.settings.weeklyProposalLimit) {
      showToast('本周发起活动预告次数已达上限');
      return;
    }
    const newWish: WishItem = {
      ...item,
      id: `wish-${Date.now()}`,
      done: false,
      createdAt: Date.now(),
    };
    setData((prev) => ({ ...prev, wishes: [newWish, ...prev.wishes] }));
    if (item.type === 'upcoming' && isWechatPushConfigured(data.settings)) {
      void sendWechatPushNotification({
        token: data.settings.pushplusToken,
        topic: data.settings.pushplusTopic,
        title: `📅 ${data.settings.dormName} · 新活动预告`,
        message: `${currentUser?.name ?? '室友'} 发起了「${item.title}」（${item.plannedDate ?? ''} ${item.plannedTime ?? ''}），快来软件里表态同意/不同意！`,
      });
    }
    showToast(item.type === 'upcoming' ? '活动预告已发布 📅' : '已加入宿舍愿望清单 ✨');
  };

  const handleRespondProposal = (wishId: string, response: ProposalResponse) => {
    setData((prev) => ({
      ...prev,
      wishes: prev.wishes.map((w) => {
        if (w.id !== wishId) return w;
        return {
          ...w,
          responses: {
            ...(w.responses || {}),
            [currentUser.id]: response,
          },
        };
      }),
    }));
    showToast(
      response === 'accepted'
        ? '已表态：同意参加 👍'
        : response === 'neutral'
          ? '已表态：中立 / 看情况 🤷'
          : '已表态：不同意 🙅',
    );
  };

  const handleToggleSupporter = (wishId: string, roommateId: string) => {
    setData((prev) => ({
      ...prev,
      wishes: prev.wishes.map((w) => {
        if (w.id !== wishId) return w;
        const exists = w.supporters.includes(roommateId);
        return {
          ...w,
          supporters: exists
            ? w.supporters.filter((id) => id !== roommateId)
            : [...w.supporters, roommateId],
        };
      }),
    }));
  };

  const handlePromoteToUpcoming = (wishId: string, date: string, time: string): boolean => {
    if (weeklyUsed >= data.settings.weeklyProposalLimit) {
      showToast(`本周已发起 ${weeklyUsed} 次，已达每周上限`);
      return false;
    }
    const initialResponses: Record<string, ProposalResponse> = {};
    data.roommates.forEach((rm) => {
      initialResponses[rm.id] = rm.id === currentUser.id ? 'accepted' : 'pending';
    });

    setData((prev) => ({
      ...prev,
      wishes: prev.wishes.map((w) =>
        w.id === wishId
          ? {
              ...w,
              type: 'upcoming',
              plannedDate: date,
              plannedTime: time,
              creatorId: currentUser.id,
              invitedIds: w.supporters.length > 0 ? w.supporters : prev.roommates.map((r) => r.id),
              responses: initialResponses,
              createdAt: Date.now(),
            }
          : w,
      ),
    }));
    if (isWechatPushConfigured(data.settings)) {
      const targetWish = data.wishes.find((w) => w.id === wishId);
      if (targetWish) {
        void sendWechatPushNotification({
          token: data.settings.pushplusToken,
          topic: data.settings.pushplusTopic,
          title: `📅 ${data.settings.dormName} · 新活动预告`,
          message: `${currentUser?.name ?? '室友'} 把愿望「${targetWish.title}」发起了活动预告，快来表态！`,
        });
      }
    }
    showToast('已发起为活动预告，等待室友表态 📅');
    return true;
  };

  const handleCompleteToDiary = (wish: WishItem) => {
    const acceptedParticipants =
      wish.type === 'upcoming'
        ? data.roommates
            .filter((rm) => wish.responses?.[rm.id] === 'accepted')
            .map((rm) => rm.id)
        : wish.supporters;

    setData((prev) => ({
      ...prev,
      wishes: prev.wishes.map((w) => (w.id === wish.id ? { ...w, done: true } : w)),
    }));
    setDraftFromWish({
      title: wish.title,
      location: wish.location || '',
      content: wish.note || '',
      participants:
        acceptedParticipants.length > 0 ? acceptedParticipants : wish.invitedIds,
    });
    setTab('diary');
  };

  const handleUpdateWish = (
    wishId: string,
    updates: Pick<WishItem, 'title' | 'note' | 'plannedDate' | 'plannedTime' | 'location' | 'invitedIds'>,
  ) => {
    const target = data.wishes.find((w) => w.id === wishId);
    if (!target || (!isAdmin && target.creatorId !== currentUser.id)) {
      showToast('仅活动发起人本人或管理员可更改');
      return;
    }
    setData((prev) => ({
      ...prev,
      wishes: prev.wishes.map((w) => (w.id === wishId ? { ...w, ...updates } : w)),
    }));
    showToast('活动修改已保存 ✨');
  };

  const handleDeleteWish = (wishId: string) => {
    const target = data.wishes.find((w) => w.id === wishId);
    if (!target || (!isAdmin && target.creatorId !== currentUser.id)) {
      showToast('仅活动发起人本人或管理员可删除');
      return;
    }
    setData((prev) => ({
      ...prev,
      wishes: prev.wishes.filter((w) => w.id !== wishId),
    }));
    showToast('已移除');
  };

  const handleAddWishComment = (wishId: string, text: string) => {
    const newComment = {
      id: `wcmt-${Date.now()}`,
      authorId: currentUser.id,
      text,
      createdAt: Date.now(),
    };
    setData((prev) => ({
      ...prev,
      wishes: prev.wishes.map((w) =>
        w.id === wishId ? { ...w, comments: [...(w.comments ?? []), newComment] } : w,
      ),
    }));
  };

  const handleDeleteWishComment = (wishId: string, commentId: string) => {
    setData((prev) => ({
      ...prev,
      wishes: prev.wishes.map((w) => {
        if (w.id !== wishId) return w;
        const target = (w.comments ?? []).find((c) => c.id === commentId);
        if (!target || (!isAdmin && target.authorId !== currentUser.id)) return w;
        return {
          ...w,
          comments: (w.comments ?? []).filter((c) => c.id !== commentId),
        };
      }),
    }));
  };

  const handleAddCourse = (course: Omit<CourseItem, 'id'>) => {
    const newCourse: CourseItem = { ...course, id: `c-${Date.now()}` };
    setData((prev) => ({ ...prev, courses: [...prev.courses, newCourse] }));
    showToast('课程已添加 📚');
  };

  const handleDeleteCourse = (id: string) => {
    setData((prev) => ({
      ...prev,
      courses: prev.courses.filter((c) => c.id !== id),
    }));
    showToast('已删除课程');
  };

  const handleBatchImportCourses = (imported: CourseItem[], replaceMine: boolean) => {
    setData((prev) => {
      const kept = replaceMine
        ? prev.courses.filter((c) => c.roommateId !== currentUser.id)
        : prev.courses;
      return {
        ...prev,
        courses: [...kept, ...imported],
      };
    });
    showToast(`已成功导入 ${imported.length} 节课 📚`);
  };

  const handleClearMyCourses = () => {
    setData((prev) => ({
      ...prev,
      courses: prev.courses.filter((c) => c.roommateId !== currentUser.id),
    }));
    showToast('已清空我的课表');
  };

  const handlePlanActivityAtSlot = (slotDesc: string) => {
    if (weeklyUsed >= data.settings.weeklyProposalLimit) {
      showToast('你本周的活动预告发起次数已用完');
      return;
    }
    setPrefillUpcoming({ plannedTime: slotDesc });
    setTab('wish');
  };

  const handleUpdateSettings = (settings: DormSettings) => {
    setData((prev) => ({
      ...prev,
      settings: isAdmin
        ? settings
        : {
            ...settings,
            weeklyProposalLimit: prev.settings.weeklyProposalLimit,
            adminIds: prev.settings.adminIds,
          },
    }));
    showToast('宿舍设置已更新 ✅');
  };

  const handleUpdateCurrentUserProfile = (updated: Roommate) => {
    setData((prev) => ({
      ...prev,
      roommates: prev.roommates.map((r) => (r.id === updated.id ? updated : r)),
    }));
    showToast('个人资料已保存 ✨');
  };

  const handleCredentialsUpdated = (updatedAccounts: AccountRecord[]) => {
    setAccounts(updatedAccounts);
    if (isCloudEnabled()) {
      void pushCloudAccounts(updatedAccounts);
    }
    showToast('账号密码已更新 🔐');
  };

  const handleImportData = (imported: AppData) => {
    setData(imported);
    showToast('数据导入成功 🎉');
  };

  const handleResetData = () => {
    const fresh = resetAppData();
    const freshAccounts = resetAccountsVault();
    setData(fresh);
    setAccounts(freshAccounts);
    if (isCloudEnabled()) {
      void pushCloudAppData(fresh);
      void pushCloudAccounts(freshAccounts);
    }
    showToast('已恢复初始数据与默认账密');
  };

  const handleCheckUpdateNow = async () => {
    const res = await checkRemoteVersion();
    if (res.hasUpdate) {
      showToast(`🚀 发现新版本 v${res.latestVersion}，正在自动更新...`);
      window.setTimeout(() => {
        void clearCachesAndReload(res.latestVersion);
      }, 700);
    } else {
      showToast(`当前已是最新版本 (v${APP_VERSION})`);
    }
  };

  const handleSendQuickNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMsg.trim()) return;
    if (!isWechatPushConfigured(data.settings)) {
      showToast('请先在「我的宿舍 → 微信消息提醒」填好 PushPlus Token');
      setNotifyModalOpen(false);
      setTab('dorm');
      return;
    }
    setSendingMsg(true);
    const res = await sendWechatPushNotification({
      token: data.settings.pushplusToken,
      topic: data.settings.pushplusTopic,
      title: `📢 ${currentUser?.name ?? '室友'} 发来宿舍消息`,
      message: quickMsg.trim(),
    });
    setSendingMsg(false);
    if (res.ok) {
      setQuickMsg('');
      setNotifyModalOpen(false);
      showToast('已推送到全宿舍微信消息 💬');
    } else {
      showToast(`发送失败：${res.error ?? '请检查 Token 或网络'}`);
    }
  };

  return (
    <div className="app-stage">
      <div className="phone-shell">
        {/* 顶部栏 */}
        <header className="top-header">
          <div className="header-title-group">
            <h1 className="header-title">
              🏠 {data.settings.dormName}
              {cloudStatus === 'connected' ? (
                <span title="云端实时同步中" style={{ color: '#16a34a', display: 'inline-flex' }}>
                  <Cloud size={15} />
                </span>
              ) : (
                <span title="本地离线模式" style={{ color: '#98a2b3', display: 'inline-flex' }}>
                  <CloudOff size={15} />
                </span>
              )}
            </h1>
            <p className="header-subtitle">{data.settings.slogan}</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setNotifyModalOpen(true)}
              title="给全宿舍发微信提醒"
              style={{
                background: isWechatPushConfigured(data.settings) ? '#ecfdf3' : '#f0f2f7',
                color: isWechatPushConfigured(data.settings) ? '#16a34a' : '#687387',
                width: 34,
                height: 34,
                borderRadius: '50%',
              }}
            >
              <Bell size={16} />
            </button>
            <button
              type="button"
              className="header-user-pill"
              onClick={() => setTab('dorm')}
              style={{ borderColor: currentUser.color }}
            >
              <span>{currentUser.avatar}</span>
              <span>{currentUser.name}</span>
            </button>
          </div>
        </header>

        {/* 发现新版本横幅 */}
        {updateBanner && (
          <div
            style={{
              background: '#eef4ff',
              color: '#1e40af',
              padding: '8px 14px',
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              borderBottom: '1px solid #dbeafe',
            }}
          >
            <span>🎉 发现新版本 v{updateBanner.version}</span>
            <button
              type="button"
              className="soft-btn primary"
              style={{ padding: '4px 10px' }}
              onClick={() => void clearCachesAndReload(updateBanner.version)}
            >
              立即更新
            </button>
          </div>
        )}

        {/* 主内容区 */}
        <main className="main-content">
          {tab === 'diary' && (
            <DiaryTab
              roommates={data.roommates}
              currentUserId={currentUser.id}
              isAdmin={isAdmin}
              activities={data.activities}
              draftFromWish={draftFromWish}
              onClearDraft={() => setDraftFromWish(null)}
              onAddActivity={handleAddActivity}
              onUpdateActivity={handleUpdateActivity}
              onDeleteActivity={handleDeleteActivity}
              onToggleParticipant={handleToggleParticipant}
              onAddComment={handleAddActivityComment}
              onDeleteComment={handleDeleteActivityComment}
            />
          )}

          {tab === 'wish' && (
            <WishTab
              roommates={data.roommates}
              currentUserId={currentUser.id}
              isAdmin={isAdmin}
              weeklyLimit={data.settings.weeklyProposalLimit}
              wishes={data.wishes}
              prefillUpcoming={prefillUpcoming}
              onClearPrefill={() => setPrefillUpcoming(null)}
              onAddWish={handleAddWish}
              onUpdateWish={handleUpdateWish}
              onRespondProposal={handleRespondProposal}
              onToggleSupporter={handleToggleSupporter}
              onPromoteToUpcoming={handlePromoteToUpcoming}
              onCompleteToDiary={handleCompleteToDiary}
              onDeleteWish={handleDeleteWish}
              onAddComment={handleAddWishComment}
              onDeleteComment={handleDeleteWishComment}
            />
          )}

          {tab === 'schedule' && (
            <ScheduleTab
              roommates={data.roommates}
              currentUserId={currentUser.id}
              courses={data.courses}
              onAddCourse={handleAddCourse}
              onDeleteCourse={handleDeleteCourse}
              onBatchImportCourses={handleBatchImportCourses}
              onClearMyCourses={handleClearMyCourses}
              onPlanActivityAtSlot={handlePlanActivityAtSlot}
            />
          )}

          {tab === 'dorm' && (
            <DormTab
              data={data}
              currentUser={currentUser}
              currentAccount={currentAccount}
              isAdmin={isAdmin}
              weeklyUsed={weeklyUsed}
              cloudStatus={cloudStatus}
              onUpdateSettings={handleUpdateSettings}
              onUpdateCurrentUserProfile={handleUpdateCurrentUserProfile}
              onCredentialsUpdated={handleCredentialsUpdated}
              onImportData={handleImportData}
              onResetData={handleResetData}
              onCloudConfigChanged={() => setCloudVersionSeed((s) => s + 1)}
              onSyncNow={() => void syncFromCloud(true)}
              onCheckUpdate={() => void handleCheckUpdateNow()}
              onLogout={handleLogout}
            />
          )}
        </main>

        {/* 底部导航栏 */}
        <nav className="bottom-nav">
          <button
            className={`nav-item ${tab === 'diary' ? 'active' : ''}`}
            onClick={() => setTab('diary')}
          >
            <BookHeart size={21} />
            <span>活动日记</span>
          </button>
          <button
            className={`nav-item ${tab === 'wish' ? 'active' : ''}`}
            onClick={() => setTab('wish')}
          >
            <Sparkles size={21} />
            <span>活动预告</span>
          </button>
          <button
            className={`nav-item ${tab === 'schedule' ? 'active' : ''}`}
            onClick={() => setTab('schedule')}
          >
            <CalendarDays size={21} />
            <span>共享课表</span>
          </button>
          <button
            className={`nav-item ${tab === 'dorm' ? 'active' : ''}`}
            onClick={() => setTab('dorm')}
          >
            <Home size={21} />
            <span>我的宿舍</span>
          </button>
        </nav>

        {notifyModalOpen && (
          <div className="modal-backdrop" onClick={() => setNotifyModalOpen(false)}>
            <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="modal-title">💬 给全宿舍发微信提醒</h3>
                <button className="icon-btn" onClick={() => setNotifyModalOpen(false)}>
                  <X size={20} />
                </button>
              </div>
              {!isWechatPushConfigured(data.settings) ? (
                <div style={{ fontSize: 13, lineHeight: 1.7, color: '#475467' }}>
                  <p style={{ marginTop: 0 }}>
                    还没有配置微信推送哦！先去 <strong>「我的宿舍 → 微信消息提醒」</strong> 填入免费的 PushPlus Token（不用装任何新软件，微信直接收提醒）。
                  </p>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => {
                      setNotifyModalOpen(false);
                      setTab('dorm');
                    }}
                  >
                    去配置微信消息提醒
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSendQuickNotice}>
                  <div className="form-group">
                    <label className="form-label">想对室友说什么？（将直接弹到大家微信里）</label>
                    <textarea
                      className="form-textarea"
                      value={quickMsg}
                      onChange={(e) => setQuickMsg(e.target.value)}
                      placeholder="例如：外卖到了帮忙拿一下 / 谁在宿舍开个门 / 今晚八点开黑！"
                      required
                    />
                  </div>
                  <button type="submit" className="primary-btn" disabled={sendingMsg}>
                    <Send size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
                    {sendingMsg ? '发送中...' : '立即推送到微信'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {toast && <div className="toast">{toast}</div>}
      </div>
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookHeart, CalendarDays, Cloud, CloudOff, Home, Sparkles } from 'lucide-react';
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
  fetchCloudSnapshot,
  isCloudEnabled,
  pushCloudAccounts,
  pushCloudAppData,
  subscribeCloudUpdates,
} from './cloudSync';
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

  // 启动时检查线上是否有新版本
  useEffect(() => {
    void checkRemoteVersion().then((res) => {
      if (res.hasUpdate) {
        setUpdateBanner({ version: res.latestVersion, notes: res.notes });
      }
    });
  }, []);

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
    setData((prev) => ({
      ...prev,
      activities: prev.activities.map((a) => (a.id === id ? { ...a, ...item } : a)),
    }));
    showToast('修改已保存 ✨');
  };

  const handleDeleteActivity = (id: string) => {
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
    showToast(response === 'accepted' ? '已表态：同意参加 👍' : '已表态：不同意 🙅');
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

  const handleDeleteWish = (wishId: string) => {
    setData((prev) => ({
      ...prev,
      wishes: prev.wishes.filter((w) => w.id !== wishId),
    }));
    showToast('已移除');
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
    setData((prev) => ({ ...prev, settings }));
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
      setUpdateBanner({ version: res.latestVersion, notes: res.notes });
      showToast(`发现新版本 v${res.latestVersion}，可立即刷新更新！`);
    } else {
      showToast(`当前已是最新版本 (v${APP_VERSION})`);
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
          <button
            type="button"
            className="header-user-pill"
            onClick={() => setTab('dorm')}
            style={{ borderColor: currentUser.color }}
          >
            <span>{currentUser.avatar}</span>
            <span>{currentUser.name}</span>
          </button>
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
              onClick={() => window.location.reload()}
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
              activities={data.activities}
              draftFromWish={draftFromWish}
              onClearDraft={() => setDraftFromWish(null)}
              onAddActivity={handleAddActivity}
              onUpdateActivity={handleUpdateActivity}
              onDeleteActivity={handleDeleteActivity}
              onToggleParticipant={handleToggleParticipant}
            />
          )}

          {tab === 'wish' && (
            <WishTab
              roommates={data.roommates}
              currentUserId={currentUser.id}
              weeklyLimit={data.settings.weeklyProposalLimit}
              wishes={data.wishes}
              prefillUpcoming={prefillUpcoming}
              onClearPrefill={() => setPrefillUpcoming(null)}
              onAddWish={handleAddWish}
              onRespondProposal={handleRespondProposal}
              onToggleSupporter={handleToggleSupporter}
              onPromoteToUpcoming={handlePromoteToUpcoming}
              onCompleteToDiary={handleCompleteToDiary}
              onDeleteWish={handleDeleteWish}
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

        {toast && <div className="toast">{toast}</div>}
      </div>
    </div>
  );
}

import React, { useRef, useState } from 'react';
import {
  Bell,
  ChevronRight,
  Cloud,
  Download,
  KeyRound,
  LogOut,
  RefreshCw,
  RotateCcw,
  Settings,
  Smartphone,
  Upload,
  UserCog,
  X,
} from 'lucide-react';
import { AccountRecord, AppData, DormSettings, Roommate } from '../types';
import { exportAppDataJson } from '../storage';
import { updateMyCredentials } from '../authStore';
import {
  APP_VERSION,
  clearLocalCloudConfig,
  getCloudConfig,
  saveLocalCloudConfig,
} from '../cloudSync';
import { sendWechatPushNotification } from '../notify';
import { CloudStatus } from '../App';

interface DormTabProps {
  data: AppData;
  currentUser: Roommate;
  currentAccount: AccountRecord;
  isAdmin: boolean;
  weeklyUsed: number;
  cloudStatus: CloudStatus;
  onUpdateSettings: (settings: DormSettings) => void;
  onUpdateCurrentUserProfile: (updated: Roommate) => void;
  onCredentialsUpdated: (accounts: AccountRecord[]) => void;
  onImportData: (data: AppData) => void;
  onResetData: () => void;
  onCloudConfigChanged: () => void;
  onSyncNow: () => void;
  onCheckUpdate: () => void;
  onLogout: () => void;
}

type SettingsPanel = null | 'profile' | 'security' | 'dorm' | 'notify' | 'cloud' | 'guide';

export const DormTab: React.FC<DormTabProps> = ({
  data,
  currentUser,
  currentAccount,
  isAdmin,
  weeklyUsed,
  cloudStatus,
  onUpdateSettings,
  onUpdateCurrentUserProfile,
  onCredentialsUpdated,
  onImportData,
  onResetData,
  onCloudConfigChanged,
  onSyncNow,
  onCheckUpdate,
  onLogout,
}) => {
  const [activePanel, setActivePanel] = useState<SettingsPanel>(null);

  // 个人资料表单
  const [myName, setMyName] = useState(currentUser.name);
  const [myAvatar, setMyAvatar] = useState(currentUser.avatar);
  const [myRole, setMyRole] = useState(currentUser.role);
  const [myColor, setMyColor] = useState(currentUser.color);

  // 账号密码表单
  const [newUsername, setNewUsername] = useState(currentAccount.username);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [credError, setCredError] = useState('');

  // 宿舍设置表单
  const [dormName, setDormName] = useState(data.settings.dormName);
  const [slogan, setSlogan] = useState(data.settings.slogan);
  const [weeklyLimit, setWeeklyLimit] = useState(String(data.settings.weeklyProposalLimit));
  const [adminIds, setAdminIds] = useState<string[]>(
    data.settings.adminIds?.length ? data.settings.adminIds : ['r1'],
  );

  // 微信通知表单
  const [pushplusToken, setPushplusToken] = useState(data.settings.pushplusToken || '');
  const [pushplusTopic, setPushplusTopic] = useState(data.settings.pushplusTopic || '');
  const [testingNotify, setTestingNotify] = useState(false);

  // 云端配置表单
  const existingCloud = getCloudConfig();
  const [cloudUrl, setCloudUrl] = useState(existingCloud.url);
  const [cloudKey, setCloudKey] = useState(existingCloud.anonKey);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openProfilePanel = () => {
    setMyName(currentUser.name);
    setMyAvatar(currentUser.avatar);
    setMyRole(currentUser.role);
    setMyColor(currentUser.color);
    setActivePanel('profile');
  };

  const openSecurityPanel = () => {
    setNewUsername(currentAccount.username);
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setCredError('');
    setActivePanel('security');
  };

  const openDormPanel = () => {
    setDormName(data.settings.dormName);
    setSlogan(data.settings.slogan);
    setWeeklyLimit(String(data.settings.weeklyProposalLimit));
    setAdminIds(data.settings.adminIds?.length ? data.settings.adminIds : ['r1']);
    setActivePanel('dorm');
  };

  const openCloudPanel = () => {
    const cfg = getCloudConfig();
    setCloudUrl(cfg.url);
    setCloudKey(cfg.anonKey);
    setActivePanel('cloud');
  };

  const openNotifyPanel = () => {
    setPushplusToken(data.settings.pushplusToken || '');
    setPushplusTopic(data.settings.pushplusTopic || '');
    setActivePanel('notify');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCurrentUserProfile({
      ...currentUser,
      name: myName.trim() || currentUser.name,
      avatar: myAvatar.trim() || '🙂',
      role: myRole.trim() || '室友',
      color: myColor,
    });
    setActivePanel(null);
  };

  const handleSaveSecurity = (e: React.FormEvent) => {
    e.preventDefault();
    setCredError('');
    if (oldPassword !== currentAccount.password) {
      setCredError('当前密码输入不正确');
      return;
    }
    const targetPassword = newPassword.trim() ? newPassword : currentAccount.password;
    if (newPassword.trim() && newPassword !== confirmPassword) {
      setCredError('两次输入的新密码不一致');
      return;
    }

    const res = updateMyCredentials(currentUser.id, newUsername, targetPassword);
    if (!res.ok) {
      setCredError(res.error);
      return;
    }
    onCredentialsUpdated(res.accounts);
    setActivePanel(null);
  };

  const handleSaveDormSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLimit = isAdmin
      ? Math.max(1, Math.min(20, Number(weeklyLimit) || 2))
      : data.settings.weeklyProposalLimit;
    onUpdateSettings({
      ...data.settings,
      dormName: dormName.trim() || '我们的宿舍',
      slogan: slogan.trim() || '四个人一起记录生活',
      weeklyProposalLimit: parsedLimit,
      adminIds: isAdmin
        ? adminIds.length > 0
          ? adminIds
          : ['r1']
        : data.settings.adminIds ?? ['r1'],
    });
    setActivePanel(null);
  };

  const toggleAdminMember = (id: string) => {
    setAdminIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev; // 至少保留一位管理员
        return prev.filter((x) => x !== id);
      }
      return [...prev, id];
    });
  };

  const handleSaveNotify = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      ...data.settings,
      pushplusToken: pushplusToken.trim(),
      pushplusTopic: pushplusTopic.trim(),
    });
    setActivePanel(null);
  };

  const handleTestNotify = async () => {
    const token = pushplusToken.trim();
    if (!token) return;
    setTestingNotify(true);
    const res = await sendWechatPushNotification({
      token,
      topic: pushplusTopic.trim(),
      title: `🔔 ${data.settings.dormName} 微信测试提醒`,
      message: `${currentUser.name} 发来一条测试消息，看到这条说明微信提醒已经彻底打通啦！`,
    });
    setTestingNotify(false);
    alert(res.ok ? '测试消息已发送！快看看微信有没有收到提醒～' : `发送失败：${res.error}`);
  };

  const handleSaveCloud = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudUrl.trim() || !cloudKey.trim()) return;
    saveLocalCloudConfig(cloudUrl, cloudKey);
    onCloudConfigChanged();
    setActivePanel(null);
  };

  const handleClearCloud = () => {
    clearLocalCloudConfig();
    setCloudUrl('');
    setCloudKey('');
    onCloudConfigChanged();
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppData;
        if (parsed && Array.isArray(parsed.roommates) && Array.isArray(parsed.activities)) {
          onImportData(parsed);
        }
      } catch {
        alert('备份文件格式不正确，请选择导出的 JSON 文件。');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const cloudStatusLabel =
    cloudStatus === 'connected'
      ? '已连接云端（四人实时同步中）'
      : cloudStatus === 'syncing'
        ? '正在连接云端...'
        : cloudStatus === 'error'
          ? '云端连接失败，请检查配置'
          : '未配置云端（当前为本地模式）';

  return (
    <div>
      {/* 当前登录成员个人名片 */}
      <div className="profile-banner">
        <div
          className="profile-avatar-circle"
          style={{ backgroundColor: currentUser.color }}
        >
          {currentUser.avatar}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>{currentUser.name}</h2>
            <span className="role-pill">{currentUser.role}</span>
            {isAdmin && (
              <span
                className="role-pill"
                style={{ background: '#fef3c7', color: '#b45309' }}
              >
                👑 管理员
              </span>
            )}
          </div>
          <div className="muted-text" style={{ marginTop: 4 }}>
            登录账号：<code>{currentAccount.username}</code> · 本周已发起预告 {weeklyUsed}/
            {data.settings.weeklyProposalLimit} 次
          </div>
        </div>
      </div>

      {/* 宿舍成员一览 */}
      <div className="card">
        <div className="card-title-row">
          <h3 className="card-title">🏠 {data.settings.dormName} 成员</h3>
          <span className="muted-text">{data.roommates.length} 人</span>
        </div>
        <div className="member-strip">
          {data.roommates.map((rm) => {
            const rmIsAdmin = (data.settings.adminIds ?? ['r1']).includes(rm.id);
            return (
              <div
                key={rm.id}
                className={`member-mini-card ${rm.id === currentUser.id ? 'is-me' : ''}`}
              >
                <div
                  className="member-mini-avatar"
                  style={{ backgroundColor: `${rm.color}20`, borderColor: rm.color }}
                >
                  {rm.avatar}
                </div>
                <div className="member-mini-name">
                  {rmIsAdmin && '👑 '}
                  {rm.name}
                  {rm.id === currentUser.id && ' (我)'}
                </div>
                <div className="member-mini-role">{rm.role}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 设置选项菜单 */}
      <div className="card" style={{ padding: '6px 14px' }}>
        <div className="settings-group-title">设置选项</div>

        <button type="button" className="setting-row" onClick={openProfilePanel}>
          <div className="setting-row-left">
            <span className="setting-icon" style={{ background: '#fff0eb', color: '#ff7a59' }}>
              <UserCog size={17} />
            </span>
            <div>
              <div className="setting-title">个人资料设置</div>
              <div className="setting-desc">修改我的昵称、头像、担当标签与主题色</div>
            </div>
          </div>
          <ChevronRight size={17} color="#98a2b3" />
        </button>

        <button type="button" className="setting-row" onClick={openSecurityPanel}>
          <div className="setting-row-left">
            <span className="setting-icon" style={{ background: '#eef4ff', color: '#4f8cff' }}>
              <KeyRound size={17} />
            </span>
            <div>
              <div className="setting-title">账号与密码</div>
              <div className="setting-desc">修改自己的登录账号与密码（统一存在账密库）</div>
            </div>
          </div>
          <ChevronRight size={17} color="#98a2b3" />
        </button>

        <button type="button" className="setting-row" onClick={openDormPanel}>
          <div className="setting-row-left">
            <span className="setting-icon" style={{ background: '#ecfdf3', color: '#16a34a' }}>
              <Settings size={17} />
            </span>
            <div>
              <div className="setting-title">宿舍信息与规则</div>
              <div className="setting-desc">
                自定义宿舍名、口号、每人每周限发起 {data.settings.weeklyProposalLimit} 次
              </div>
            </div>
          </div>
          <ChevronRight size={17} color="#98a2b3" />
        </button>

        <button type="button" className="setting-row" onClick={openNotifyPanel}>
          <div className="setting-row-left">
            <span className="setting-icon" style={{ background: '#ecfdf3', color: '#16a34a' }}>
              <Bell size={17} />
            </span>
            <div>
              <div className="setting-title">微信消息提醒（免装新软件）</div>
              <div className="setting-desc">
                {data.settings.pushplusToken
                  ? data.settings.pushplusTopic
                    ? `已开启全宿舍群发 · 群组：${data.settings.pushplusTopic}`
                    : '已开启微信提醒（单人模式，填群组编码可群发4人）'
                  : '未开启 · 1分钟配置，发预告直接弹微信消息'}
              </div>
            </div>
          </div>
          <ChevronRight size={17} color="#98a2b3" />
        </button>

        <button type="button" className="setting-row" onClick={openCloudPanel}>
          <div className="setting-row-left">
            <span className="setting-icon" style={{ background: '#e0f2fe', color: '#0284c7' }}>
              <Cloud size={17} />
            </span>
            <div>
              <div className="setting-title">云端联网同步 & 检查更新</div>
              <div className="setting-desc">{cloudStatusLabel}</div>
            </div>
          </div>
          <ChevronRight size={17} color="#98a2b3" />
        </button>

        <button
          type="button"
          className="setting-row"
          style={{ borderBottom: 'none' }}
          onClick={() => setActivePanel('guide')}
        >
          <div className="setting-row-left">
            <span className="setting-icon" style={{ background: '#f3e8ff', color: '#8b5cf6' }}>
              <Smartphone size={17} />
            </span>
            <div>
              <div className="setting-title">装到手机与数据备份</div>
              <div className="setting-desc">导出/导入备份，当前版本 v{APP_VERSION}</div>
            </div>
          </div>
          <ChevronRight size={17} color="#98a2b3" />
        </button>
      </div>

      {/* 切换账号 / 退出登录 */}
      <button
        type="button"
        className="secondary-btn"
        style={{
          color: '#dc2626',
          borderColor: '#fecaca',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
        }}
        onClick={onLogout}
      >
        <LogOut size={16} />
        退出登录 / 切换室友账号
      </button>

      {/* 抽屉 1：个人资料设置 */}
      {activePanel === 'profile' && (
        <div className="modal-backdrop" onClick={() => setActivePanel(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">修改个人资料</h3>
              <button className="icon-btn" onClick={() => setActivePanel(null)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveProfile}>
              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">我的昵称</label>
                  <input
                    className="form-input"
                    value={myName}
                    onChange={(e) => setMyName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">头像 Emoji</label>
                  <input
                    className="form-input"
                    value={myAvatar}
                    onChange={(e) => setMyAvatar(e.target.value)}
                    maxLength={4}
                  />
                </div>
              </div>
              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">宿舍担当 / 标签</label>
                  <input
                    className="form-input"
                    value={myRole}
                    onChange={(e) => setMyRole(e.target.value)}
                    placeholder="如：舍长 / 干饭王"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">专属主题色</label>
                  <input
                    type="color"
                    className="form-input"
                    style={{ height: 42, padding: 4 }}
                    value={myColor}
                    onChange={(e) => setMyColor(e.target.value)}
                  />
                </div>
              </div>
              <button type="submit" className="primary-btn">
                保存个人资料
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 抽屉 2：账号与密码设置 */}
      {activePanel === 'security' && (
        <div className="modal-backdrop" onClick={() => setActivePanel(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">修改我的账号与密码</h3>
              <button className="icon-btn" onClick={() => setActivePanel(null)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveSecurity}>
              <div className="form-group">
                <label className="form-label">新登录账号</label>
                <input
                  className="form-input"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="至少 2 位，不能与其他室友重复"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">当前密码（验证身份）*</label>
                <input
                  type="password"
                  className="form-input"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  placeholder="请输入当前密码"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">新密码（不改密码可留空）</label>
                <input
                  type="password"
                  className="form-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="至少 4 位"
                />
              </div>
              {newPassword && (
                <div className="form-group">
                  <label className="form-label">确认新密码</label>
                  <input
                    type="password"
                    className="form-input"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="请再次输入新密码"
                    required
                  />
                </div>
              )}

              {credError && <div className="form-error">{credError}</div>}

              <button type="submit" className="primary-btn">
                保存账号密码
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 抽屉 3：宿舍信息与规则 */}
      {activePanel === 'dorm' && (
        <div className="modal-backdrop" onClick={() => setActivePanel(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">宿舍信息与规则设置</h3>
              <button className="icon-btn" onClick={() => setActivePanel(null)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveDormSettings}>
              <div className="form-group">
                <label className="form-label">自定义宿舍名</label>
                <input
                  className="form-input"
                  value={dormName}
                  onChange={(e) => setDormName(e.target.value)}
                  placeholder="例如：408 快乐小窝"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">宿舍口号 / 签名</label>
                <input
                  className="form-input"
                  value={slogan}
                  onChange={(e) => setSlogan(e.target.value)}
                  placeholder="一句属于你们宿舍的话"
                />
              </div>
              <div className="form-group">
                <label className="form-label">每人每周限定发起活动预告次数（仅管理员可修改）</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  disabled={!isAdmin}
                  className="form-input"
                  style={!isAdmin ? { opacity: 0.65, cursor: 'not-allowed' } : undefined}
                  value={weeklyLimit}
                  onChange={(e) => setWeeklyLimit(e.target.value)}
                />
                {!isAdmin && (
                  <div className="muted-text" style={{ marginTop: 4, fontSize: 11 }}>
                    当前每周上限由管理员统一设定
                  </div>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">
                  👑 管理员成员（管理员可编辑/删除任意活动，至少保留 1 人）
                </label>
                <div className="roommate-pills">
                  {data.roommates.map((rm) => {
                    const checked = adminIds.includes(rm.id);
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        disabled={!isAdmin}
                        className={`roommate-pill ${checked ? 'checked' : ''}`}
                        style={
                          checked
                            ? { backgroundColor: '#d97706', opacity: isAdmin ? 1 : 0.7 }
                            : { opacity: isAdmin ? 1 : 0.6 }
                        }
                        onClick={() => isAdmin && toggleAdminMember(rm.id)}
                      >
                        {rm.avatar} {rm.name} {checked ? '👑' : ''}
                      </button>
                    );
                  })}
                </div>
                {!isAdmin && (
                  <div className="muted-text" style={{ marginTop: 4, fontSize: 11 }}>
                    仅当前管理员可以修改管理员名单
                  </div>
                )}
              </div>

              <button type="submit" className="primary-btn">
                保存宿舍设置
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 抽屉 3.5：微信消息提醒设置 (PushPlus) */}
      {activePanel === 'notify' && (
        <div className="modal-backdrop" onClick={() => setActivePanel(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">💬 微信消息提醒设置</h3>
              <button className="icon-btn" onClick={() => setActivePanel(null)}>
                <X size={20} />
              </button>
            </div>
            <div
              style={{
                background: '#ecfdf3',
                border: '1px solid #bbf7d0',
                borderRadius: 12,
                padding: '10px 12px',
                fontSize: 12,
                lineHeight: 1.65,
                color: '#166534',
                marginBottom: 12,
              }}
            >
              <div><strong>1 分钟免费开通（不用装任何新软件）：</strong></div>
              <div>1. 浏览器打开 <code>pushplus.plus</code>，用微信扫码登录，复制你的 <strong>Token</strong> 填到下面。</div>
              <div>2. 想群发给四位室友：在 PushPlus 左侧点 <strong>「一对多推送 → 新建群组」</strong>，把生成的二维码发宿舍群让室友微信扫一下，再把<strong>群组编码</strong>填到下面即可！</div>
            </div>

            <form onSubmit={handleSaveNotify}>
              <div className="form-group">
                <label className="form-label">PushPlus Token *</label>
                <input
                  className="form-input"
                  value={pushplusToken}
                  onChange={(e) => setPushplusToken(e.target.value)}
                  placeholder="粘贴从 pushplus.plus 复制的 Token"
                />
              </div>

              <div className="form-group">
                <label className="form-label">群组编码（选填，填了就同时推送给 4 位室友）</label>
                <input
                  className="form-input"
                  value={pushplusTopic}
                  onChange={(e) => setPushplusTopic(e.target.value)}
                  placeholder="例如：dorm408（不填则只推给自己测试）"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  className="secondary-btn"
                  disabled={testingNotify || !pushplusToken.trim()}
                  onClick={() => void handleTestNotify()}
                >
                  {testingNotify ? '发送中...' : '发一条微信测试'}
                </button>
                <button type="submit" className="primary-btn" style={{ marginTop: 0 }}>
                  保存微信提醒
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 抽屉 4：云端联网同步与版本更新 */}
      {activePanel === 'cloud' && (
        <div className="modal-backdrop" onClick={() => setActivePanel(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">☁️ 云端联网同步与更新</h3>
              <button className="icon-btn" onClick={() => setActivePanel(null)}>
                <X size={20} />
              </button>
            </div>

            <div
              style={{
                background: cloudStatus === 'connected' ? '#ecfdf3' : '#f8fafc',
                color: cloudStatus === 'connected' ? '#15803d' : '#475467',
                border: '1px solid #eaedf4',
                borderRadius: 12,
                padding: '10px 12px',
                fontSize: 13,
                fontWeight: 600,
                marginBottom: 12,
              }}
            >
              状态：{cloudStatusLabel}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
              <button type="button" className="secondary-btn" onClick={onSyncNow}>
                <RefreshCw size={14} style={{ verticalAlign: -2, marginRight: 4 }} />
                立即同步数据
              </button>
              <button type="button" className="secondary-btn" onClick={onCheckUpdate}>
                <Cloud size={14} style={{ verticalAlign: -2, marginRight: 4 }} />
                检查软件更新
              </button>
            </div>

            {existingCloud.source === 'env' ? (
              <div className="muted-text" style={{ lineHeight: 1.6 }}>
                当前已通过部署环境变量自动连接云端，四位室友打开网址即可自动同步，无需手动填写。
              </div>
            ) : (
              <form onSubmit={handleSaveCloud}>
                <div className="form-group">
                  <label className="form-label">Supabase Project URL</label>
                  <input
                    className="form-input"
                    value={cloudUrl}
                    onChange={(e) => setCloudUrl(e.target.value)}
                    placeholder="https://xxxx.supabase.co"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Supabase Publishable / Anon Key</label>
                  <input
                    className="form-input"
                    value={cloudKey}
                    onChange={(e) => setCloudKey(e.target.value)}
                    placeholder="粘贴你的公开 Key"
                    required
                  />
                </div>
                <button type="submit" className="primary-btn">
                  保存并连接云端
                </button>
                {existingCloud.source === 'local' && (
                  <button
                    type="button"
                    className="secondary-btn"
                    style={{ marginTop: 8 }}
                    onClick={handleClearCloud}
                  >
                    断开云端，切回本地模式
                  </button>
                )}
              </form>
            )}
          </div>
        </div>
      )}

      {/* 抽屉 5：装机指南与数据备份 */}
      {activePanel === 'guide' && (
        <div className="modal-backdrop" onClick={() => setActivePanel(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">装到手机与数据备份</h3>
              <button className="icon-btn" onClick={() => setActivePanel(null)}>
                <X size={20} />
              </button>
            </div>
            <div style={{ fontSize: 13, lineHeight: 1.75, color: '#475467', marginBottom: 14 }}>
              <div>
                <strong>1. 局域网体验</strong>：手机连同一 Wi-Fi，用浏览器打开终端显示的 Network 地址。
              </div>
              <div>
                <strong>2. 苹果 iPhone</strong>：Safari 打开网址 → 底部「分享」→「添加到主屏幕」。
              </div>
              <div>
                <strong>3. 安卓手机</strong>：可添加到桌面，或后续打包成独立 <code>.apk</code> 安装包。
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button className="secondary-btn" onClick={() => exportAppDataJson(data)}>
                <Download size={14} style={{ verticalAlign: -2, marginRight: 4 }} />
                导出数据备份
              </button>
              <button className="secondary-btn" onClick={() => fileInputRef.current?.click()}>
                <Upload size={14} style={{ verticalAlign: -2, marginRight: 4 }} />
                导入数据备份
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                style={{ display: 'none' }}
                onChange={handleImportFile}
              />
            </div>

            <button
              className="secondary-btn"
              style={{ marginTop: 10, color: '#dc2626', borderColor: '#fecaca' }}
              onClick={() => {
                if (window.confirm('确定要恢复初始示例数据和默认账号密码吗？')) {
                  onResetData();
                  setActivePanel(null);
                }
              }}
            >
              <RotateCcw size={14} style={{ verticalAlign: -2, marginRight: 4 }} />
              恢复初始数据与默认账密
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, KeyRound, Lock, User } from 'lucide-react';
import { AccountRecord, Roommate } from '../types';
import { verifyLogin } from '../authStore';

interface LoginScreenProps {
  dormName: string;
  slogan: string;
  roommates: Roommate[];
  accounts: AccountRecord[];
  onLoginSuccess: (roommateId: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  dormName,
  slogan,
  roommates,
  accounts,
  onLoginSuccess,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showHint, setShowHint] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const result = verifyLogin(username, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onLoginSuccess(result.account.roommateId);
  };

  const quickFill = (acc: AccountRecord) => {
    setUsername(acc.username);
    setPassword(acc.password);
    setError('');
  };

  return (
    <div className="app-stage">
      <div className="phone-shell login-shell">
        <div className="login-scroll">
          <div className="login-brand">
            <div className="login-logo">🏠</div>
            <h1 className="login-dorm-name">{dormName}</h1>
            <p className="login-slogan">{slogan}</p>
          </div>

          <div className="card login-card">
            <h2 className="login-heading">成员登录</h2>
            <p className="muted-text" style={{ marginTop: 0, marginBottom: 16 }}>
              请使用自己的宿舍账号登录，登录后可在「我的宿舍 → 设置」修改账号和密码
            </p>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">账号</label>
                <div className="input-with-icon">
                  <User size={16} color="#98a2b3" />
                  <input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="请输入登录账号"
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">密码</label>
                <div className="input-with-icon">
                  <Lock size={16} color="#98a2b3" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="请输入登录密码"
                    autoComplete="current-password"
                    required
                  />
                </div>
              </div>

              {error && <div className="form-error">{error}</div>}

              <button type="submit" className="primary-btn" style={{ marginTop: 8 }}>
                进入宿舍小窝
              </button>
            </form>
          </div>

          {/* 方便首次测试的账号提示（统一读取自集中账密库） */}
          <div className="card" style={{ padding: '12px 14px' }}>
            <button
              type="button"
              className="hint-toggle"
              onClick={() => setShowHint((v) => !v)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <KeyRound size={14} /> 查看成员初始/当前测试账号（点击一键填入）
              </span>
              {showHint ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {showHint && (
              <div className="quick-account-list">
                {accounts.map((acc) => {
                  const rm = roommates.find((r) => r.id === acc.roommateId);
                  return (
                    <button
                      type="button"
                      key={acc.roommateId}
                      className="quick-account-item"
                      onClick={() => quickFill(acc)}
                    >
                      <span>
                        {rm?.avatar ?? '👤'} <strong>{rm?.name ?? acc.roommateId}</strong>
                      </span>
                      <span className="muted-text">
                        账号: <code>{acc.username}</code>
                      </span>
                    </button>
                  );
                })}
                <div className="muted-text" style={{ fontSize: 11, marginTop: 4 }}>
                  初始默认密码均为 <code>123456</code>（所有账密均集中保存在 authStore 账密库中）
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

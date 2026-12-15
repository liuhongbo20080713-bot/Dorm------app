import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  MapPin,
  MinusCircle,
  Plus,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { ProposalResponse, Roommate, WishItem, WishType } from '../types';
import { CommentSection } from './CommentSection';

interface WishTabProps {
  roommates: Roommate[];
  currentUserId: string;
  isAdmin: boolean;
  weeklyLimit: number;
  wishes: WishItem[];
  prefillUpcoming: { plannedTime: string } | null;
  onClearPrefill: () => void;
  onAddWish: (item: Omit<WishItem, 'id' | 'createdAt' | 'done'>) => void;
  onUpdateWish: (
    wishId: string,
    updates: Pick<WishItem, 'title' | 'note' | 'plannedDate' | 'plannedTime' | 'location' | 'invitedIds'>,
  ) => void;
  onRespondProposal: (wishId: string, response: ProposalResponse) => void;
  onToggleSupporter: (wishId: string, roommateId: string) => void;
  onPromoteToUpcoming: (wishId: string, date: string, time: string) => boolean;
  onCompleteToDiary: (wish: WishItem) => void;
  onDeleteWish: (wishId: string) => void;
  onAddComment: (wishId: string, text: string) => void;
  onDeleteComment: (wishId: string, commentId: string) => void;
}

export function getStartOfThisWeekMs(): number {
  const now = new Date();
  const day = now.getDay(); // 0=周日, 1=周一...
  const diffToMonday = day === 0 ? 6 : day - 1;
  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - diffToMonday,
    0,
    0,
    0,
    0,
  );
  return monday.getTime();
}

function getDaysDiffText(dateStr?: string): { text: string; soon: boolean } | null {
  if (!dateStr) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(dateStr + 'T00:00:00');
  const diff = Math.round((target.getTime() - today.getTime()) / 86400000);
  if (diff === 0) return { text: '就是今天！', soon: true };
  if (diff === 1) return { text: '明天出发', soon: true };
  if (diff > 1) return { text: `还有 ${diff} 天`, soon: diff <= 3 };
  return { text: `已过 ${Math.abs(diff)} 天`, soon: false };
}

function defaultFutureDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

export const WishTab: React.FC<WishTabProps> = ({
  roommates,
  currentUserId,
  isAdmin,
  weeklyLimit,
  wishes,
  prefillUpcoming,
  onClearPrefill,
  onAddWish,
  onUpdateWish,
  onRespondProposal,
  onToggleSupporter,
  onPromoteToUpcoming,
  onCompleteToDiary,
  onDeleteWish,
  onAddComment,
  onDeleteComment,
}) => {
  const [subTab, setSubTab] = useState<WishType>('upcoming');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWishId, setEditingWishId] = useState<string | null>(null);

  const [formType, setFormType] = useState<WishType>('upcoming');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [plannedDate, setPlannedDate] = useState(defaultFutureDate());
  const [plannedTime, setPlannedTime] = useState('18:30');
  const [location, setLocation] = useState('');
  const [invitedIds, setInvitedIds] = useState<string[]>(roommates.map((r) => r.id));

  // 计算当前登录用户本周已发起的活动预告次数
  const weeklyUsed = useMemo(() => {
    const weekStart = getStartOfThisWeekMs();
    return wishes.filter(
      (w) =>
        w.type === 'upcoming' &&
        w.creatorId === currentUserId &&
        w.createdAt >= weekStart,
    ).length;
  }, [wishes, currentUserId]);

  const weeklyRemaining = Math.max(0, weeklyLimit - weeklyUsed);

  React.useEffect(() => {
    if (prefillUpcoming) {
      setSubTab('upcoming');
      if (weeklyRemaining <= 0) {
        onClearPrefill();
        return;
      }
      setFormType('upcoming');
      setTitle('');
      setNote('');
      setPlannedDate(defaultFutureDate());
      setPlannedTime(prefillUpcoming.plannedTime);
      setLocation('');
      setInvitedIds(roommates.map((r) => r.id));
      setModalOpen(true);
      onClearPrefill();
    }
  }, [prefillUpcoming, onClearPrefill, roommates, weeklyRemaining]);

  const list = useMemo(() => {
    return wishes
      .filter((w) => w.type === subTab && !w.done)
      .sort((a, b) => {
        if (subTab === 'upcoming') {
          return (a.plannedDate || '9999').localeCompare(b.plannedDate || '9999');
        }
        return b.supporters.length - a.supporters.length || b.createdAt - a.createdAt;
      });
  }, [wishes, subTab]);

  const openModal = () => {
    setEditingWishId(null);
    const targetType = subTab;
    setFormType(targetType);
    setTitle('');
    setNote('');
    setPlannedDate(defaultFutureDate());
    setPlannedTime('18:30');
    setLocation('');
    setInvitedIds(roommates.map((r) => r.id));
    setModalOpen(true);
  };

  const openEditModal = (item: WishItem) => {
    setEditingWishId(item.id);
    setFormType(item.type);
    setTitle(item.title);
    setNote(item.note);
    setPlannedDate(item.plannedDate || defaultFutureDate());
    setPlannedTime(item.plannedTime || '18:30');
    setLocation(item.location || '');
    setInvitedIds(item.invitedIds.length > 0 ? item.invitedIds : roommates.map((r) => r.id));
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (editingWishId) {
      onUpdateWish(editingWishId, {
        title: title.trim(),
        note: note.trim(),
        plannedDate: formType === 'upcoming' ? plannedDate : undefined,
        plannedTime: formType === 'upcoming' ? plannedTime : undefined,
        location: location.trim() || undefined,
        invitedIds: invitedIds.length > 0 ? invitedIds : [currentUserId],
      });
      setModalOpen(false);
      return;
    }

    if (formType === 'upcoming' && weeklyRemaining <= 0) {
      return;
    }

    const initialResponses: Record<string, ProposalResponse> = {};
    roommates.forEach((rm) => {
      initialResponses[rm.id] = rm.id === currentUserId ? 'accepted' : 'neutral';
    });

    onAddWish({
      type: formType,
      title: title.trim(),
      note: note.trim(),
      plannedDate: formType === 'upcoming' ? plannedDate : undefined,
      plannedTime: formType === 'upcoming' ? plannedTime : undefined,
      location: location.trim() || undefined,
      creatorId: currentUserId,
      invitedIds: invitedIds.length > 0 ? invitedIds : [currentUserId],
      responses: formType === 'upcoming' ? initialResponses : {},
      supporters: formType === 'wish' ? invitedIds : [currentUserId],
    });
    setSubTab(formType);
    setModalOpen(false);
  };

  return (
    <div>
      <div className="segmented">
        <button
          className={`segmented-btn ${subTab === 'upcoming' ? 'active' : ''}`}
          onClick={() => setSubTab('upcoming')}
        >
          📅 活动预告 ({wishes.filter((w) => w.type === 'upcoming' && !w.done).length})
        </button>
        <button
          className={`segmented-btn ${subTab === 'wish' ? 'active' : ''}`}
          onClick={() => setSubTab('wish')}
        >
          ✨ 愿望清单 ({wishes.filter((w) => w.type === 'wish' && !w.done).length})
        </button>
      </div>

      {/* 每人每周发起活动次数额度条 */}
      {subTab === 'upcoming' && (
        <div className={`quota-banner ${weeklyRemaining === 0 ? 'exhausted' : ''}`}>
          <div>
            <strong>本周发起活动额度</strong>
            <div style={{ fontSize: 11, opacity: 0.85, marginTop: 2 }}>
              每人每周限发起 {weeklyLimit} 次活动预告，周一自动重置
            </div>
          </div>
          <div className="quota-count">
            剩余 <strong>{weeklyRemaining}</strong> / {weeklyLimit} 次
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <div className="empty-state">
          {subTab === 'upcoming'
            ? '近期还没有活动预告，点右下角「+」发起一个吧！'
            : '愿望清单空空的，点右下角「+」写下想和室友一起做的事吧 ✨'}
        </div>
      ) : (
        list.map((item) => {
          const countdown = item.type === 'upcoming' ? getDaysDiffText(item.plannedDate) : null;
          const creator = roommates.find((r) => r.id === item.creatorId);
          const canManage = isAdmin || item.creatorId === currentUserId;
          const rawMyResponse = item.responses?.[currentUserId];
          const myResponse: ProposalResponse =
            !rawMyResponse || rawMyResponse === 'pending' ? 'neutral' : rawMyResponse;

          const getStatus = (rmId: string): ProposalResponse => {
            const st = item.responses?.[rmId];
            return !st || st === 'pending' ? 'neutral' : st;
          };

          const acceptedCount = roommates.filter(
            (rm) => getStatus(rm.id) === 'accepted',
          ).length;
          const neutralCount = roommates.filter(
            (rm) => getStatus(rm.id) === 'neutral',
          ).length;
          const declinedCount = roommates.filter(
            (rm) => getStatus(rm.id) === 'declined',
          ).length;

          return (
            <div className="card" key={item.id}>
              <div className="activity-header">
                <div>
                  <h3 className="activity-title">{item.title}</h3>
                  {creator && (
                    <div className="creator-line">
                      活动发起人：{creator.avatar} <strong>{creator.name}</strong>
                    </div>
                  )}
                </div>
                {countdown ? (
                  <span className={`countdown-badge ${countdown.soon ? 'soon' : ''}`}>
                    {countdown.text}
                  </span>
                ) : (
                  <span className="category-tag">
                    {item.supporters.length}/{roommates.length} 人想去
                  </span>
                )}
              </div>

              {(item.plannedDate || item.plannedTime || item.location) && (
                <div className="meta-row">
                  {(item.plannedDate || item.plannedTime) && (
                    <span className="meta-item">
                      <CalendarClock size={13} />
                      {item.plannedDate} {item.plannedTime}
                    </span>
                  )}
                  {item.location && (
                    <span className="meta-item">
                      <MapPin size={13} />
                      {item.location}
                    </span>
                  )}
                </div>
              )}

              {item.note && <p className="activity-content">{item.note}</p>}

              {item.type === 'upcoming' ? (
                <>
                  {/* 提出者勾选的参与人 */}
                  <div className="proposal-box">
                    <div className="proposal-row-label">
                      <UserCheck size={13} /> 提出者勾选的参与人：
                      <span>
                        {item.invitedIds.length === roommates.length
                          ? '全体成员'
                          : item.invitedIds
                              .map((id) => roommates.find((r) => r.id === id)?.name)
                              .filter(Boolean)
                              .join('、') || '未指定'}
                      </span>
                    </div>

                    {/* 全体成员表态状态 */}
                    <div className="proposal-row-label" style={{ marginTop: 8 }}>
                      全员表态（同意 {acceptedCount} · 中立 {neutralCount} · 不同意 {declinedCount}）：
                    </div>
                    <div className="response-grid">
                      {roommates.map((rm) => {
                        const status = getStatus(rm.id);
                        const isInvited = item.invitedIds.includes(rm.id);
                        return (
                          <div
                            key={rm.id}
                            className={`response-chip ${status}`}
                            title={isInvited ? '在拟参与名单中' : '未在拟参与名单中'}
                          >
                            <span>
                              {rm.avatar} {rm.name}
                            </span>
                            <span className="response-status-text">
                              {status === 'accepted'
                                ? '同意'
                                : status === 'neutral'
                                  ? '中立'
                                  : status === 'declined'
                                    ? '不同意'
                                    : '待定'}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* 当前登录用户自主表态按钮 */}
                    <div className="my-vote-bar">
                      <span className="muted-text">我的表态：</span>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className={`vote-btn accept ${myResponse === 'accepted' ? 'active' : ''}`}
                          onClick={() => onRespondProposal(item.id, 'accepted')}
                        >
                          <ThumbsUp size={13} /> 同意
                        </button>
                        <button
                          type="button"
                          className={`vote-btn neutral ${myResponse === 'neutral' ? 'active' : ''}`}
                          onClick={() => onRespondProposal(item.id, 'neutral')}
                        >
                          <MinusCircle size={13} /> 中立
                        </button>
                        <button
                          type="button"
                          className={`vote-btn decline ${myResponse === 'declined' ? 'active' : ''}`}
                          onClick={() => onRespondProposal(item.id, 'declined')}
                        >
                          <ThumbsDown size={13} /> 不同意
                        </button>
                      </div>
                    </div>
                  </div>

                  {canManage && (
                    <div className="action-row" style={{ justifyContent: 'space-between' }}>
                      <button
                        className="soft-btn green"
                        onClick={() => onCompleteToDiary(item)}
                      >
                        <CheckCircle2 size={13} />
                        玩完了，转成活动日记
                      </button>
                      <div style={{ display: 'flex', gap: 2 }}>
                        <button
                          className="icon-btn"
                          onClick={() => openEditModal(item)}
                          aria-label="编辑预告"
                          title="编辑活动（仅发起人或管理员可用）"
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          className="icon-btn danger"
                          onClick={() => onDeleteWish(item.id)}
                          aria-label="删除预告"
                          title="删除活动（仅发起人或管理员可用）"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {/* 愿望清单 */}
                  <div className="checkin-section">
                    <div className="roommate-pills">
                      {roommates.map((rm) => {
                        const active = item.supporters.includes(rm.id);
                        return (
                          <button
                            key={rm.id}
                            type="button"
                            className={`roommate-pill ${active ? 'checked' : ''}`}
                            style={active ? { backgroundColor: rm.color } : undefined}
                            onClick={() => onToggleSupporter(item.id, rm.id)}
                          >
                            <span>{rm.avatar}</span>
                            <span>{rm.name}</span>
                            {active && <Check size={12} />}
                          </button>
                        );
                      })}
                    </div>
                    {canManage && (
                      <div style={{ display: 'flex', gap: 2 }}>
                        <button
                          className="icon-btn"
                          onClick={() => openEditModal(item)}
                          aria-label="编辑愿望"
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          className="icon-btn danger"
                          onClick={() => onDeleteWish(item.id)}
                          aria-label="删除愿望"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="action-row">
                    <button
                      className="soft-btn primary"
                      onClick={() => onPromoteToUpcoming(item.id, defaultFutureDate(), '18:30')}
                    >
                      <Sparkles size={13} />
                      发起为活动预告
                    </button>
                    <button
                      className="soft-btn green"
                      onClick={() => onCompleteToDiary(item)}
                    >
                      <CheckCircle2 size={13} />
                      已完成，写日记
                    </button>
                  </div>
                </>
              )}

              <CommentSection
                comments={item.comments ?? []}
                roommates={roommates}
                currentUserId={currentUserId}
                isAdmin={isAdmin}
                onAddComment={(txt) => onAddComment(item.id, txt)}
                onDeleteComment={(cid) => onDeleteComment(item.id, cid)}
              />
            </div>
          );
        })
      )}

      <button className="fab" onClick={openModal} aria-label="新增预告或愿望">
        <Plus size={26} />
      </button>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {editingWishId
                  ? formType === 'upcoming'
                    ? '编辑活动预告'
                    : '编辑愿望清单'
                  : formType === 'upcoming'
                    ? '发起宿舍活动预告'
                    : '添加宿舍愿望清单'}
              </h3>
              <button className="icon-btn" onClick={() => setModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            {!editingWishId && (
              <div className="segmented">
                <button
                  type="button"
                  className={`segmented-btn ${formType === 'upcoming' ? 'active' : ''}`}
                  onClick={() => setFormType('upcoming')}
                >
                  活动预告
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${formType === 'wish' ? 'active' : ''}`}
                  onClick={() => setFormType('wish')}
                >
                  愿望清单
                </button>
              </div>
            )}

            {!editingWishId && formType === 'upcoming' && weeklyRemaining <= 0 ? (
              <div className="limit-warning-box">
                <Clock size={24} />
                <div style={{ fontWeight: 700, marginTop: 6 }}>
                  你本周的发起次数已用完（{weeklyUsed}/{weeklyLimit} 次）
                </div>
                <div className="muted-text" style={{ marginTop: 4 }}>
                  下周一会自动恢复额度，也可以切换到「愿望清单」先记下来，或在「我的宿舍 → 设置」调整每周限额。
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label className="form-label">活动主题 *</label>
                  <input
                    className="form-input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="例如：周五去吃自助烤肉 / 一起看电影"
                    required
                  />
                </div>

                {formType === 'upcoming' && (
                  <div className="form-row-2">
                    <div className="form-group">
                      <label className="form-label">预计日期</label>
                      <input
                        type="date"
                        className="form-input"
                        value={plannedDate}
                        onChange={(e) => setPlannedDate(e.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">时间备注</label>
                      <input
                        className="form-input"
                        value={plannedTime}
                        onChange={(e) => setPlannedTime(e.target.value)}
                        placeholder="18:30 或 周五下午"
                      />
                    </div>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">地点（选填）</label>
                  <input
                    className="form-input"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="例如：万达广场 / 操场"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    {formType === 'upcoming'
                      ? '勾选拟参与人（发布后全体成员可自行决定是否同意）'
                      : '谁想去？'}
                  </label>
                  <div className="roommate-pills">
                    {roommates.map((rm) => {
                      const checked = invitedIds.includes(rm.id);
                      return (
                        <button
                          key={rm.id}
                          type="button"
                          className={`roommate-pill ${checked ? 'checked' : ''}`}
                          style={checked ? { backgroundColor: rm.color } : undefined}
                          onClick={() =>
                            setInvitedIds((prev) =>
                              prev.includes(rm.id)
                                ? prev.filter((x) => x !== rm.id)
                                : [...prev, rm.id],
                            )
                          }
                        >
                          <span>{rm.avatar}</span>
                          <span>{rm.name}</span>
                          {checked && <Check size={12} />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">补充说明</label>
                  <textarea
                    className="form-textarea"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="写点活动安排、预算或集合提醒..."
                  />
                </div>

                <button type="submit" className="primary-btn">
                  {editingWishId
                    ? '保存修改'
                    : formType === 'upcoming'
                      ? `发布活动预告（本周剩 ${weeklyRemaining} 次）`
                      : '加入愿望清单'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

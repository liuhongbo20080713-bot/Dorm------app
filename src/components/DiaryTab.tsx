import React, { useMemo, useState } from 'react';
import {
  Calendar,
  MapPin,
  Plus,
  Search,
  Trash2,
  Edit3,
  X,
  Check,
} from 'lucide-react';
import {
  ACTIVITY_CATEGORIES,
  ActivityCategory,
  ActivityLog,
  Roommate,
} from '../types';
import { CommentSection } from './CommentSection';

interface DiaryTabProps {
  roommates: Roommate[];
  currentUserId: string;
  isAdmin: boolean;
  activities: ActivityLog[];
  draftFromWish: { title: string; location: string; content: string; participants: string[] } | null;
  onClearDraft: () => void;
  onAddActivity: (item: Omit<ActivityLog, 'id' | 'createdAt'>) => void;
  onUpdateActivity: (id: string, item: Omit<ActivityLog, 'id' | 'createdAt'>) => void;
  onDeleteActivity: (id: string) => void;
  onToggleParticipant: (activityId: string, roommateId: string) => void;
  onAddComment: (activityId: string, text: string) => void;
  onDeleteComment: (activityId: string, commentId: string) => void;
}

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

function nowTimeStr(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const DiaryTab: React.FC<DiaryTabProps> = ({
  roommates,
  currentUserId,
  isAdmin,
  activities,
  draftFromWish,
  onClearDraft,
  onAddActivity,
  onUpdateActivity,
  onDeleteActivity,
  onToggleParticipant,
  onAddComment,
  onDeleteComment,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ActivityCategory | '全部'>('全部');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayStr());
  const [time, setTime] = useState(nowTimeStr());
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<ActivityCategory>('聚餐');
  const [content, setContent] = useState('');
  const [participants, setParticipants] = useState<string[]>(roommates.map((r) => r.id));

  React.useEffect(() => {
    if (draftFromWish) {
      setEditingId(null);
      setTitle(draftFromWish.title);
      setDate(todayStr());
      setTime(nowTimeStr());
      setLocation(draftFromWish.location);
      setCategory('出游');
      setContent(draftFromWish.content);
      setParticipants(
        draftFromWish.participants.length > 0
          ? draftFromWish.participants
          : roommates.map((r) => r.id),
      );
      setModalOpen(true);
      onClearDraft();
    }
  }, [draftFromWish, onClearDraft, roommates]);

  const filtered = useMemo(() => {
    return [...activities]
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
      .filter((item) => {
        if (selectedCategory !== '全部' && item.category !== selectedCategory) return false;
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q) ||
          item.content.toLowerCase().includes(q)
        );
      });
  }, [activities, search, selectedCategory]);

  const openCreateModal = () => {
    setEditingId(null);
    setTitle('');
    setDate(todayStr());
    setTime(nowTimeStr());
    setLocation('');
    setCategory('聚餐');
    setContent('');
    setParticipants(roommates.map((r) => r.id));
    setModalOpen(true);
  };

  const openEditModal = (act: ActivityLog) => {
    setEditingId(act.id);
    setTitle(act.title);
    setDate(act.date);
    setTime(act.time);
    setLocation(act.location);
    setCategory(act.category);
    setContent(act.content);
    setParticipants(act.participants);
    setModalOpen(true);
  };

  const toggleFormParticipant = (id: string) => {
    setParticipants((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload = {
      title: title.trim(),
      date: date || todayStr(),
      time: time || '18:00',
      location: location.trim() || '宿舍',
      category,
      content: content.trim(),
      participants,
      creatorId: editingId
        ? activities.find((a) => a.id === editingId)?.creatorId ?? currentUserId
        : currentUserId,
    };
    if (editingId) {
      onUpdateActivity(editingId, payload);
    } else {
      onAddActivity(payload);
    }
    setModalOpen(false);
  };

  return (
    <div>
      {/* 搜索框 */}
      <div className="search-bar">
        <Search size={16} color="#98a2b3" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索活动标题、地点或日记内容..."
        />
        {search && (
          <button className="icon-btn" onClick={() => setSearch('')} aria-label="清除搜索">
            <X size={14} />
          </button>
        )}
      </div>

      {/* 分类筛选 */}
      <div className="chip-row">
        {(['全部', ...ACTIVITY_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            className={`chip ${selectedCategory === cat ? 'active' : ''}`}
            onClick={() => setSelectedCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* 活动卡片列表 */}
      {filtered.length === 0 ? (
        <div className="empty-state">
          还没有符合条件的活动记录，点右下角「+」记下第一笔吧 ✨
        </div>
      ) : (
        filtered.map((act) => {
          const creator = roommates.find((r) => r.id === act.creatorId);
          const canManage = isAdmin || act.creatorId === currentUserId;
          return (
            <div className="card" key={act.id}>
              <div className="activity-header">
                <div>
                  <h3 className="activity-title">{act.title}</h3>
                  <div className="creator-line">
                    活动发起人：
                    {creator ? (
                      <>
                        {creator.avatar} <strong>{creator.name}</strong>
                      </>
                    ) : (
                      <strong>宿舍成员</strong>
                    )}
                  </div>
                </div>
                <span className="category-tag">{act.category}</span>
              </div>

              <div className="meta-row">
                <span className="meta-item">
                  <Calendar size={13} />
                  {act.date} {act.time}
                </span>
                <span className="meta-item">
                  <MapPin size={13} />
                  {act.location}
                </span>
              </div>

              {act.content && <p className="activity-content">{act.content}</p>}

              <div className="checkin-section">
                <div className="roommate-pills">
                  {roommates.map((rm) => {
                    const joined = act.participants.includes(rm.id);
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        className={`roommate-pill ${joined ? 'checked' : ''}`}
                        style={joined ? { backgroundColor: rm.color } : undefined}
                        onClick={() => onToggleParticipant(act.id, rm.id)}
                        title={joined ? '点击取消打卡' : '点击为TA打卡'}
                      >
                        <span>{rm.avatar}</span>
                        <span>{rm.name}</span>
                        {joined && <Check size={12} />}
                      </button>
                    );
                  })}
                </div>

                {canManage && (
                  <div style={{ display: 'flex', gap: 2 }}>
                    <button
                      className="icon-btn"
                      onClick={() => openEditModal(act)}
                      aria-label="编辑日记"
                      title="编辑活动（仅发起人或管理员可用）"
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      className="icon-btn danger"
                      onClick={() => onDeleteActivity(act.id)}
                      aria-label="删除日记"
                      title="删除活动（仅发起人或管理员可用）"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </div>

              <CommentSection
                comments={act.comments ?? []}
                roommates={roommates}
                currentUserId={currentUserId}
                isAdmin={isAdmin}
                onAddComment={(txt) => onAddComment(act.id, txt)}
                onDeleteComment={(cid) => onDeleteComment(act.id, cid)}
              />
            </div>
          );
        })
      )}

      {/* 悬浮新建按钮 */}
      <button className="fab" onClick={openCreateModal} aria-label="记录新活动">
        <Plus size={26} />
      </button>

      {/* 新建 / 编辑活动弹窗 */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editingId ? '编辑活动日记' : '记一笔宿舍活动'}</h3>
              <button className="icon-btn" onClick={() => setModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">活动标题 *</label>
                <input
                  className="form-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例如：南门吃烤肉 / 宿舍夜聊"
                  required
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">日期</label>
                  <input
                    type="date"
                    className="form-input"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">时间</label>
                  <input
                    type="time"
                    className="form-input"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">地点</label>
                  <input
                    className="form-input"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="例如：校门口 / 408宿舍"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">活动分类</label>
                  <select
                    className="form-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ActivityCategory)}
                  >
                    {ACTIVITY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">谁参加了？（点击勾选打卡）</label>
                <div className="roommate-pills">
                  {roommates.map((rm) => {
                    const checked = participants.includes(rm.id);
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        className={`roommate-pill ${checked ? 'checked' : ''}`}
                        style={checked ? { backgroundColor: rm.color } : undefined}
                        onClick={() => toggleFormParticipant(rm.id)}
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
                <label className="form-label">文字记录</label>
                <textarea
                  className="form-textarea"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="记下今天发生了什么好玩的事..."
                />
              </div>

              <button type="submit" className="primary-btn">
                {editingId ? '保存修改' : '发布活动日记'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

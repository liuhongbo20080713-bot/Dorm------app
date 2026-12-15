import React, { useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { ActivityComment, Roommate } from '../types';

interface CommentSectionProps {
  comments: ActivityComment[];
  roommates: Roommate[];
  currentUserId: string;
  isAdmin: boolean;
  onAddComment: (text: string) => void;
  onDeleteComment: (commentId: string) => void;
}

function formatCommentTime(ts: number): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${m}/${day} ${h}:${min}`;
}

export const CommentSection: React.FC<CommentSectionProps> = ({
  comments,
  roommates,
  currentUserId,
  isAdmin,
  onAddComment,
  onDeleteComment,
}) => {
  const [inputOpen, setInputOpen] = useState(false);
  const [text, setText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onAddComment(trimmed);
    setText('');
  };

  return (
    <div className="comments-wrap">
      {comments.length > 0 && (
        <div className="comments-list">
          {comments.map((c) => {
            const author = roommates.find((r) => r.id === c.authorId);
            const canDelete = isAdmin || c.authorId === currentUserId;
            return (
              <div className="comment-item" key={c.id}>
                <div style={{ minWidth: 0, wordBreak: 'break-word' }}>
                  <span>
                    {author?.avatar ?? '👤'} <strong>{author?.name ?? '室友'}</strong>
                    <span className="comment-meta">{formatCommentTime(c.createdAt)}</span>
                  </span>
                  <div style={{ marginTop: 2, color: '#364152' }}>{c.text}</div>
                </div>
                {canDelete && (
                  <button
                    type="button"
                    className="icon-btn danger"
                    style={{ padding: 3, flexShrink: 0 }}
                    onClick={() => onDeleteComment(c.id)}
                    aria-label="删除评论"
                    title="删除评论"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {inputOpen ? (
        <form className="comment-form" onSubmit={handleSubmit}>
          <input
            className="comment-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="写一句评论或吐槽..."
            maxLength={200}
            autoFocus
          />
          <button type="submit" className="comment-send-btn">
            发送
          </button>
          <button
            type="button"
            className="icon-btn"
            style={{ padding: 5 }}
            onClick={() => setInputOpen(false)}
            aria-label="收起输入框"
          >
            <X size={14} />
          </button>
        </form>
      ) : (
        <button
          type="button"
          className="soft-btn"
          style={{ padding: '5px 10px', fontSize: 12 }}
          onClick={() => setInputOpen(true)}
        >
          <MessageCircle size={13} />
          {comments.length > 0 ? `写评论 (${comments.length})` : '评论'}
        </button>
      )}
    </div>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Plus,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { CourseItem, DAYS_LABEL, Roommate, TIME_SLOTS } from '../types';
import {
  ParsedCourse,
  buildCoursesForRoommate,
  parsePlainTextSchedule,
  parseScheduleFile,
} from '../scheduleParser';

interface ScheduleTabProps {
  roommates: Roommate[];
  currentUserId: string;
  courses: CourseItem[];
  onAddCourse: (course: Omit<CourseItem, 'id'>) => void;
  onDeleteCourse: (id: string) => void;
  onBatchImportCourses: (courses: CourseItem[], replaceMine: boolean) => void;
  onClearMyCourses: () => void;
  onPlanActivityAtSlot: (slotDesc: string) => void;
}

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

function getWeekDates(weekOffset: number): {
  iso: string;
  shortLabel: string;
  dayNum: number;
  isToday: boolean;
}[] {
  const now = new Date();
  const todayIso = toIsoDate(now);
  const jsDay = now.getDay(); // 0=周日, 1=周一
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + diffToMonday + weekOffset * 7,
  );

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const iso = toIsoDate(d);
    return {
      iso,
      shortLabel: `${d.getMonth() + 1}/${d.getDate()}`,
      dayNum: i + 1,
      isToday: iso === todayIso,
    };
  });
}

export const ScheduleTab: React.FC<ScheduleTabProps> = ({
  roommates,
  currentUserId,
  courses,
  onAddCourse,
  onDeleteCourse,
  onBatchImportCourses,
  onClearMyCourses,
  onPlanActivityAtSlot,
}) => {
  const [selectedRoommate, setSelectedRoommate] = useState<string>('all');
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [activeCell, setActiveCell] = useState<{
    day: number;
    slot: number;
    dateIso: string;
  } | null>(null);

  const [newRoommateId, setNewRoommateId] = useState<string>(currentUserId);
  const [courseName, setCourseName] = useState('');
  const [courseLocation, setCourseLocation] = useState('');
  const [repeatWeekly, setRepeatWeekly] = useState(false);

  // 一键导入课表状态
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [parsedPreview, setParsedPreview] = useState<ParsedCourse[]>([]);
  const [replaceMine, setReplaceMine] = useState(true);
  const [importHint, setImportHint] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentUser = roommates.find((r) => r.id === currentUserId);
  const weekDates = useMemo(() => getWeekDates(weekOffset), [weekOffset]);

  const weekRangeTitle = `${weekDates[0].shortLabel} - ${weekDates[6].shortLabel}`;

  const openCellDetail = (day: number, slot: number, dateIso: string) => {
    setActiveCell({ day, slot, dateIso });
    setNewRoommateId(selectedRoommate === 'all' ? currentUserId : selectedRoommate);
    setCourseName('');
    setCourseLocation('');
    setRepeatWeekly(false);
  };

  const getCellCourses = (day: number, slot: number, dateIso: string, filterRoommate = true) => {
    return courses.filter((c) => {
      if (c.slot !== slot) return false;
      // 有具体日期的课程只在对应日期显示；无日期的课程按星期几每周重复显示
      const matchDate = c.date ? c.date === dateIso : c.day === day;
      if (!matchDate) return false;
      if (!filterRoommate || selectedRoommate === 'all') return true;
      return c.roommateId === selectedRoommate;
    });
  };

  const handleAddCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCell || !courseName.trim()) return;
    onAddCourse({
      roommateId: newRoommateId,
      date: repeatWeekly ? undefined : activeCell.dateIso,
      day: activeCell.day,
      slot: activeCell.slot,
      name: courseName.trim(),
      location: courseLocation.trim(),
    });
    setCourseName('');
    setCourseLocation('');
  };

  const openImportModal = () => {
    setImportText('');
    setParsedPreview([]);
    setReplaceMine(true);
    setImportHint('');
    setImportOpen(true);
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const parsed = parseScheduleFile(file.name, content);
      const sorted = [...parsed].sort((a, b) =>
        (a.date || '').localeCompare(b.date || '') || a.day - b.day || a.slot - b.slot,
      );
      setParsedPreview(sorted);
      setImportHint(
        sorted.length > 0
          ? `已从「${file.name}」按真实日期识别出 ${sorted.length} 节课`
          : `未能从「${file.name}」识别出课程，试试复制课表文字粘贴到下方`,
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleParseText = () => {
    const parsed = parsePlainTextSchedule(importText);
    setParsedPreview(parsed);
    setImportHint(
      parsed.length > 0
        ? `已识别出 ${parsed.length} 节课，确认无误点下方导入`
        : '暂未识别出课程，请确保每行包含“周几”和“节次”（如：周一 1-2节 高等数学 一舍204）',
    );
  };

  const handleConfirmImport = () => {
    if (parsedPreview.length === 0) return;
    const built = buildCoursesForRoommate(currentUserId, parsedPreview);
    onBatchImportCourses(built, replaceMine);
    setImportOpen(false);
    setSelectedRoommate(currentUserId);
  };

  const activeCellCourses = activeCell
    ? getCellCourses(activeCell.day, activeCell.slot, activeCell.dateIso, false)
    : [];

  const myCourseCount = courses.filter((c) => c.roommateId === currentUserId).length;

  return (
    <div>
      {/* 日历周切换栏 */}
      <div
        className="card"
        style={{
          padding: '9px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 10,
        }}
      >
        <button
          type="button"
          className="icon-btn"
          onClick={() => setWeekOffset((w) => w - 1)}
          aria-label="上一周"
        >
          <ChevronLeft size={18} />
        </button>

        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>
            📅 {weekRangeTitle}{' '}
            {weekOffset === 0
              ? '（本周）'
              : weekOffset > 0
                ? `（+${weekOffset}周）`
                : `（${weekOffset}周）`}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {weekOffset !== 0 && (
            <button
              type="button"
              className="soft-btn primary"
              style={{ padding: '4px 8px', fontSize: 11 }}
              onClick={() => setWeekOffset(0)}
            >
              回本周
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={() => setWeekOffset((w) => w + 1)}
            aria-label="下一周"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {/* 室友筛选栏 */}
      <div className="chip-row">
        <button
          className={`chip ${selectedRoommate === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedRoommate('all')}
        >
          👥 全员共同空闲
        </button>
        {roommates.map((rm) => (
          <button
            key={rm.id}
            className={`chip ${selectedRoommate === rm.id ? 'active' : ''}`}
            style={
              selectedRoommate === rm.id
                ? { backgroundColor: rm.color, borderColor: rm.color, color: '#fff' }
                : undefined
            }
            onClick={() => setSelectedRoommate(rm.id)}
          >
            {rm.avatar} {rm.name}
          </button>
        ))}
      </div>

      {/* 一键导入 & 清空工具栏 */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <button
          type="button"
          className="soft-btn primary"
          style={{ flex: 1, justifyContent: 'center', padding: '9px 10px' }}
          onClick={openImportModal}
        >
          <Upload size={14} /> 一键导入我的课表
        </button>
        {myCourseCount > 0 && (
          <button
            type="button"
            className="soft-btn"
            style={{ color: '#dc2626', background: '#fef2f2', padding: '9px 12px' }}
            onClick={() => {
              if (
                window.confirm(
                  `确定清空「${currentUser?.name ?? '我'}」当前的 ${myCourseCount} 条课程记录吗？（不会影响其他室友）`,
                )
              ) {
                onClearMyCourses();
              }
            }}
          >
            <Trash2 size={14} /> 清空我的
          </button>
        )}
      </div>

      {/* 绿色空闲提示 */}
      <div className="schedule-legend">
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
          <Users size={15} />
          {selectedRoommate === 'all'
            ? '绿色格子 = 当天该时段四人都没课，点一下直接约活动！'
            : '左右点箭头可翻看每周真实日历课表'}
        </span>
      </div>

      {/* 课表网格 */}
      <div className="timetable-wrap">
        <div className="timetable-grid">
          <div className="tt-head">节次</div>
          {weekDates.map((wd, idx) => (
            <div
              className="tt-head"
              key={wd.iso}
              style={
                wd.isToday
                  ? {
                      color: '#ff7a59',
                      background: '#fff0eb',
                      borderRadius: 8,
                    }
                  : undefined
              }
            >
              <div>{DAYS_LABEL[idx]}</div>
              <div style={{ fontSize: 10, fontWeight: 500, opacity: 0.85 }}>{wd.shortLabel}</div>
            </div>
          ))}

          {TIME_SLOTS.map((slot) => (
            <React.Fragment key={slot.id}>
              <div className="tt-slot-label">
                <strong style={{ color: '#1e2433' }}>{slot.label}</strong>
                <span>{slot.range}</span>
              </div>

              {weekDates.map((wd) => {
                const cellCourses = getCellCourses(wd.dayNum, slot.id, wd.iso);
                const isAllFree = selectedRoommate === 'all' && cellCourses.length === 0;

                return (
                  <button
                    key={`${wd.iso}-${slot.id}`}
                    type="button"
                    className={`tt-cell ${isAllFree ? 'all-free' : ''}`}
                    onClick={() => openCellDetail(wd.dayNum, slot.id, wd.iso)}
                  >
                    {selectedRoommate === 'all' ? (
                      isAllFree ? (
                        <span className="tt-free-tag">全员空</span>
                      ) : (
                        <>
                          <div className="tt-dots">
                            {cellCourses.map((c) => {
                              const rm = roommates.find((r) => r.id === c.roommateId);
                              return (
                                <span
                                  key={c.id}
                                  className="tt-dot"
                                  style={{ backgroundColor: rm?.color ?? '#94a3b8' }}
                                  title={`${rm?.name}: ${c.name}`}
                                />
                              );
                            })}
                          </div>
                          <span style={{ fontSize: 10, color: '#687387', fontWeight: 600 }}>
                            {cellCourses.length}人有课
                          </span>
                        </>
                      )
                    ) : cellCourses.length > 0 ? (
                      <div
                        className="tt-course-mini"
                        style={{
                          backgroundColor:
                            roommates.find((r) => r.id === selectedRoommate)?.color ?? '#4f8cff',
                        }}
                      >
                        <div>{cellCourses[0].name}</div>
                        {cellCourses[0].location && (
                          <div className="tt-course-room">{cellCourses[0].location}</div>
                        )}
                      </div>
                    ) : (
                      <span style={{ fontSize: 11, color: '#cbd5e1' }}>+</span>
                    )}
                  </button>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 一键导入课表抽屉 */}
      {importOpen && (
        <div className="modal-backdrop" onClick={() => setImportOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">📥 一键导入课表（{currentUser?.name}）</h3>
              <button className="icon-btn" onClick={() => setImportOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #eaedf4',
                borderRadius: 12,
                padding: '10px 12px',
                fontSize: 12,
                lineHeight: 1.65,
                color: '#475467',
                marginBottom: 12,
              }}
            >
              <div>
                <strong>方式 1（推荐，严格按真实日历日期导入）</strong>：
                直接选择导出的 <code>.ics</code> 日历文件（不会把 1 月的课串到本周！），或选择保存的教务网页 <code>.html</code>。
              </div>
              <div style={{ marginTop: 4 }}>
                <strong>方式 2（复制粘贴）</strong>：按行粘贴每周固定课表，如{' '}
                <code>周一 1-2节 高等数学 一舍204</code>
              </div>
            </div>

            <button
              type="button"
              className="secondary-btn"
              style={{
                marginBottom: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                borderStyle: 'dashed',
                borderColor: '#ff7a59',
                color: '#ff7a59',
                background: '#fff8f6',
              }}
              onClick={() => fileInputRef.current?.click()}
            >
              <FileUp size={16} /> 选择课表文件（.ics / .html / .csv / .txt）
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".ics,.html,.htm,.csv,.txt,text/calendar,text/html,text/plain"
              style={{ display: 'none' }}
              onChange={handleFilePick}
            />

            <div className="form-group">
              <label className="form-label">或直接粘贴课表文字</label>
              <textarea
                className="form-textarea"
                style={{ minHeight: 84 }}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={'周一 1-2节 高等数学 一舍204\n周三 5-6节 数据结构 信息楼405'}
              />
              <button
                type="button"
                className="soft-btn primary"
                style={{ marginTop: 6 }}
                onClick={handleParseText}
              >
                智能识别上方文字
              </button>
            </div>

            {importHint && (
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: parsedPreview.length > 0 ? '#15803d' : '#b45309',
                  background: parsedPreview.length > 0 ? '#ecfdf3' : '#fffbeb',
                  padding: '8px 10px',
                  borderRadius: 10,
                  marginBottom: 10,
                }}
              >
                {importHint}
              </div>
            )}

            {parsedPreview.length > 0 && (
              <>
                <div
                  style={{
                    maxHeight: 150,
                    overflowY: 'auto',
                    border: '1px solid #eaedf4',
                    borderRadius: 12,
                    padding: 8,
                    marginBottom: 10,
                    background: '#fafbfe',
                  }}
                >
                  {parsedPreview.map((item, idx) => (
                    <div
                      key={`${item.date || 'w'}-${item.day}-${item.slot}-${idx}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                        fontSize: 12,
                        padding: '4px 2px',
                        borderBottom:
                          idx === parsedPreview.length - 1 ? 'none' : '1px dashed #eaedf4',
                      }}
                    >
                      <span>
                        <strong>
                          {item.date ? `${item.date} ` : ''}
                          {DAYS_LABEL[item.day - 1]}{' '}
                          {TIME_SLOTS.find((s) => s.id === item.slot)?.label}
                        </strong>{' '}
                        {item.name}
                      </span>
                      {item.location && <span className="muted-text">{item.location}</span>}
                    </div>
                  ))}
                </div>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 12,
                    color: '#475467',
                    marginBottom: 10,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={replaceMine}
                    onChange={(e) => setReplaceMine(e.target.checked)}
                  />
                  导入时替换我当前的旧课表（不影响其他 3 位室友）
                </label>

                <button type="button" className="primary-btn" onClick={handleConfirmImport}>
                  <CheckCircle2 size={15} style={{ verticalAlign: -2, marginRight: 5 }} />
                  确认导入 {parsedPreview.length} 节课
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* 格子详情与加课抽屉 */}
      {activeCell && (
        <div className="modal-backdrop" onClick={() => setActiveCell(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {activeCell.dateIso} ({DAYS_LABEL[activeCell.day - 1]}) ·{' '}
                {TIME_SLOTS.find((s) => s.id === activeCell.slot)?.label}
              </h3>
              <button className="icon-btn" onClick={() => setActiveCell(null)}>
                <X size={20} />
              </button>
            </div>

            {/* 当前时段课程情况 */}
            <div style={{ marginBottom: 14 }}>
              {activeCellCourses.length === 0 ? (
                <div
                  style={{
                    background: '#ecfdf3',
                    color: '#15803d',
                    padding: 12,
                    borderRadius: 14,
                    fontSize: 13,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span>🎉 当天这个时段四个人都没课！</span>
                  <button
                    className="soft-btn green"
                    style={{ background: '#16a34a', color: '#fff' }}
                    onClick={() => {
                      const slotLabel = TIME_SLOTS.find((s) => s.id === activeCell.slot)?.label;
                      onPlanActivityAtSlot(
                        `${activeCell.dateIso} ${DAYS_LABEL[activeCell.day - 1]} ${slotLabel}`,
                      );
                      setActiveCell(null);
                    }}
                  >
                    <CalendarPlus size={14} /> 约个活动
                  </button>
                </div>
              ) : (
                activeCellCourses.map((course) => {
                  const rm = roommates.find((r) => r.id === course.roommateId);
                  return (
                    <div
                      key={course.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 12px',
                        borderRadius: 12,
                        background: '#f8fafc',
                        border: '1px solid #eaedf4',
                        marginBottom: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: '50%',
                            background: rm?.color ?? '#94a3b8',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 15,
                          }}
                        >
                          {rm?.avatar ?? '👤'}
                        </span>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 700 }}>
                            {course.name}{' '}
                            <span style={{ fontSize: 12, fontWeight: 500, color: '#687387' }}>
                              ({rm?.name})
                            </span>
                          </div>
                          <div style={{ fontSize: 12, color: '#687387' }}>
                            {course.location || '未填教室'} ·{' '}
                            {course.date ? `${course.date}` : '每周重复'}
                          </div>
                        </div>
                      </div>
                      <button
                        className="icon-btn danger"
                        onClick={() => onDeleteCourse(course.id)}
                        aria-label="删除课程"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* 给该时段加一节课 */}
            <form
              onSubmit={handleAddCourse}
              style={{ borderTop: '1px dashed #eaedf4', paddingTop: 14 }}
            >
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>
                <Plus size={14} style={{ verticalAlign: -2 }} /> 在此时段添加课程
              </div>

              <div className="form-group">
                <label className="form-label">哪位室友的课？</label>
                <div className="roommate-pills">
                  {roommates.map((rm) => (
                    <button
                      key={rm.id}
                      type="button"
                      className={`roommate-pill ${newRoommateId === rm.id ? 'checked' : ''}`}
                      style={newRoommateId === rm.id ? { backgroundColor: rm.color } : undefined}
                      onClick={() => setNewRoommateId(rm.id)}
                    >
                      {rm.avatar} {rm.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">课程名称 *</label>
                  <input
                    className="form-input"
                    value={courseName}
                    onChange={(e) => setCourseName(e.target.value)}
                    placeholder="如：高等数学"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">教室（选填）</label>
                  <input
                    className="form-input"
                    value={courseLocation}
                    onChange={(e) => setCourseLocation(e.target.value)}
                    placeholder="如：一舍 204"
                  />
                </div>
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  color: '#475467',
                  marginBottom: 10,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={repeatWeekly}
                  onChange={(e) => setRepeatWeekly(e.target.checked)}
                />
                设为每周{DAYS_LABEL[activeCell.day - 1]}固定重复（不勾则仅 {activeCell.dateIso} 当天）
              </label>

              <button type="submit" className="primary-btn">
                添加课程
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

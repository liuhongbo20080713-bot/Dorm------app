import React, { useState } from 'react';
import { CalendarPlus, Plus, Trash2, Users, X } from 'lucide-react';
import { CourseItem, DAYS_LABEL, Roommate, TIME_SLOTS } from '../types';

interface ScheduleTabProps {
  roommates: Roommate[];
  courses: CourseItem[];
  onAddCourse: (course: Omit<CourseItem, 'id'>) => void;
  onDeleteCourse: (id: string) => void;
  onPlanActivityAtSlot: (slotDesc: string) => void;
}

export const ScheduleTab: React.FC<ScheduleTabProps> = ({
  roommates,
  courses,
  onAddCourse,
  onDeleteCourse,
  onPlanActivityAtSlot,
}) => {
  const [selectedRoommate, setSelectedRoommate] = useState<string>('all');
  const [activeCell, setActiveCell] = useState<{ day: number; slot: number } | null>(null);

  const [newRoommateId, setNewRoommateId] = useState<string>(roommates[0]?.id ?? 'r1');
  const [courseName, setCourseName] = useState('');
  const [courseLocation, setCourseLocation] = useState('');

  const openCellDetail = (day: number, slot: number) => {
    setActiveCell({ day, slot });
    setNewRoommateId(selectedRoommate === 'all' ? roommates[0]?.id ?? 'r1' : selectedRoommate);
    setCourseName('');
    setCourseLocation('');
  };

  const getCellCourses = (day: number, slot: number) => {
    return courses.filter((c) => {
      if (c.day !== day || c.slot !== slot) return false;
      if (selectedRoommate === 'all') return true;
      return c.roommateId === selectedRoommate;
    });
  };

  const handleAddCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCell || !courseName.trim()) return;
    onAddCourse({
      roommateId: newRoommateId,
      day: activeCell.day,
      slot: activeCell.slot,
      name: courseName.trim(),
      location: courseLocation.trim() || '待定教室',
    });
    setCourseName('');
    setCourseLocation('');
  };

  const activeCellCourses = activeCell
    ? courses.filter((c) => c.day === activeCell.day && c.slot === activeCell.slot)
    : [];

  return (
    <div>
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

      {/* 绿色空闲提示 */}
      <div className="schedule-legend">
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
          <Users size={15} />
          {selectedRoommate === 'all'
            ? '绿色格子 = 四个人都没课，点一下可直接约活动！'
            : '点击任意格子可以添加或删除课程'}
        </span>
      </div>

      {/* 课表网格 */}
      <div className="timetable-wrap">
        <div className="timetable-grid">
          <div className="tt-head">节次</div>
          {DAYS_LABEL.map((day) => (
            <div className="tt-head" key={day}>
              {day}
            </div>
          ))}

          {TIME_SLOTS.map((slot) => (
            <React.Fragment key={slot.id}>
              <div className="tt-slot-label">
                <strong style={{ color: '#1e2433' }}>{slot.label}</strong>
                <span>{slot.range}</span>
              </div>

              {DAYS_LABEL.map((_, idx) => {
                const dayNum = idx + 1;
                const cellCourses = getCellCourses(dayNum, slot.id);
                const isAllFree = selectedRoommate === 'all' && cellCourses.length === 0;

                return (
                  <button
                    key={`${dayNum}-${slot.id}`}
                    type="button"
                    className={`tt-cell ${isAllFree ? 'all-free' : ''}`}
                    onClick={() => openCellDetail(dayNum, slot.id)}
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
                        <div className="tt-course-room">{cellCourses[0].location}</div>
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

      {/* 格子详情与加课抽屉 */}
      {activeCell && (
        <div className="modal-backdrop" onClick={() => setActiveCell(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {DAYS_LABEL[activeCell.day - 1]} ·{' '}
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
                  <span>🎉 这个时段四个人都没课！</span>
                  <button
                    className="soft-btn green"
                    style={{ background: '#16a34a', color: '#fff' }}
                    onClick={() => {
                      const slotLabel = TIME_SLOTS.find((s) => s.id === activeCell.slot)?.label;
                      onPlanActivityAtSlot(`${DAYS_LABEL[activeCell.day - 1]} ${slotLabel}`);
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
                          <div style={{ fontSize: 12, color: '#687387' }}>{course.location}</div>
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
                  <label className="form-label">教室</label>
                  <input
                    className="form-input"
                    value={courseLocation}
                    onChange={(e) => setCourseLocation(e.target.value)}
                    placeholder="如：一教 204"
                  />
                </div>
              </div>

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

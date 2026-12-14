import React, { useMemo, useState } from 'react';
import { Copy, X, Loader2, CheckSquare, Square, FileText, Zap, ClipboardList } from 'lucide-react';
import { Course, Material, Assignment, ActiveLearning, AL_TYPES } from '../types';

// Copy teaching materials, Active Learning activities or assignments from another
// course into this one: pick a course, then a week, then all or some of its items.

export type CopyKind = 'materials' | 'active_learning' | 'assignments';
export type CopyRow = Material | Assignment | ActiveLearning;

const KIND_TEXT: Record<CopyKind, { label: string; unit: string; color: string; icon: React.ReactNode }> = {
  materials: { label: 'เอกสารประกอบการสอน', unit: 'รายการ', color: 'indigo', icon: <FileText size={15} /> },
  active_learning: { label: 'Active Learning', unit: 'กิจกรรม', color: 'green', icon: <Zap size={15} /> },
  assignments: { label: 'งานมอบหมาย', unit: 'งาน', color: 'indigo', icon: <ClipboardList size={15} /> },
};

const MATERIAL_TYPE: Record<string, string> = { slides: 'Slides', video: 'Video', document: 'เอกสาร', link: 'ลิงก์' };

interface Item {
  id: string;
  title: string;
  week: number | null;
  detail: string;
  row: CopyRow;
}

const toItems = (kind: CopyKind, courseId: string, materials: Material[], assignments: Assignment[], activities: ActiveLearning[]): Item[] => {
  const byCreated = (a: { created_at?: string }, b: { created_at?: string }) =>
    (a.created_at || '').localeCompare(b.created_at || '');
  if (kind === 'materials') {
    return materials.filter(m => m.course_id === courseId).sort(byCreated).map(m => ({
      id: m.material_id, title: m.title, week: m.week_number ?? null,
      detail: MATERIAL_TYPE[m.type] || m.type, row: m,
    }));
  }
  if (kind === 'assignments') {
    return assignments.filter(a => a.course_id === courseId).sort(byCreated).map(a => ({
      id: a.assignment_id, title: a.title, week: a.week_number ?? null,
      detail: a.due_date ? `กำหนดส่งเดิม ${a.due_date}` : '', row: a,
    }));
  }
  return activities.filter(a => a.course_id === courseId).sort(byCreated).map(a => ({
    id: a.activity_id, title: a.title, week: a.week_number ?? null,
    detail: [AL_TYPES.find(t => t.type_id === a.type_id)?.name, a.duration, a.is_assignment ? 'มีงานให้ส่ง' : '']
      .filter(Boolean).join(' · '),
    row: a,
  }));
};

interface Props {
  kind: CopyKind;
  targetCourse: Course;
  courses: Course[];
  materials: Material[];
  assignments: Assignment[];
  activities: ActiveLearning[];
  onClose: () => void;
  /** Copy the rows into the target course; `week` null keeps each row's own week. */
  onCopy: (rows: CopyRow[], week: number | null) => Promise<void>;
}

export const CopyItemsModal: React.FC<Props> = ({
  kind, targetCourse, courses, materials, assignments, activities, onClose, onCopy,
}) => {
  const text = KIND_TEXT[kind];

  // Other courses that have something of this kind, newest term first.
  const sourceCourses = useMemo(() => courses
    .filter(c => c.course_id !== targetCourse.course_id)
    .map(c => ({ course: c, count: toItems(kind, c.course_id, materials, assignments, activities).length }))
    .filter(x => x.count > 0)
    .sort((a, b) => (b.course.year - a.course.year) || (b.course.semester_id - a.course.semester_id)
      || a.course.course_code.localeCompare(b.course.course_code)),
  [courses, targetCourse.course_id, kind, materials, assignments, activities]);

  const [courseId, setCourseId] = useState(sourceCourses[0]?.course.course_id ?? '');
  const items = useMemo(() => (courseId ? toItems(kind, courseId, materials, assignments, activities) : []),
    [kind, courseId, materials, assignments, activities]);

  // Weeks of the chosen course that have items ('none' = no week set).
  const weeks = useMemo(() => {
    const m = new Map<number | 'none', number>();
    items.forEach(it => { const k = it.week ?? 'none'; m.set(k, (m.get(k) || 0) + 1); });
    return [...m.entries()].sort((a, b) => (a[0] === 'none' ? 1 : b[0] === 'none' ? -1 : (a[0] as number) - (b[0] as number)));
  }, [items]);

  const [week, setWeek] = useState<number | 'none' | 'all'>('all');
  const shown = week === 'all' ? items : items.filter(it => (it.week ?? 'none') === week);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const allShownSelected = shown.length > 0 && shown.every(it => selected.has(it.id));
  const toggle = (id: string) => setSelected(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleAllShown = () => setSelected(prev => {
    const next = new Set(prev);
    shown.forEach(it => (allShownSelected ? next.delete(it.id) : next.add(it.id)));
    return next;
  });

  const totalWeeks = targetCourse.total_weeks || 15;
  const [targetWeek, setTargetWeek] = useState<'same' | number>('same');
  const [copying, setCopying] = useState(false);
  const [error, setError] = useState('');

  const chooseCourse = (id: string) => { setCourseId(id); setWeek('all'); setSelected(new Set()); setError(''); };
  const chooseWeek = (w: number | 'none' | 'all') => {
    setWeek(w);
    // Picking a week selects all of its items; untick the ones not wanted.
    const ids = (w === 'all' ? items : items.filter(it => (it.week ?? 'none') === w)).map(it => it.id);
    setSelected(new Set(ids));
  };

  const chosen = items.filter(it => selected.has(it.id));

  const submit = async () => {
    if (!chosen.length || copying) return;
    setCopying(true); setError('');
    try {
      await onCopy(chosen.map(it => it.row), targetWeek === 'same' ? null : targetWeek);
    } catch (e) {
      setError((e as Error).message || 'คัดลอกไม่สำเร็จ');
      setCopying(false);
    }
  };

  const headerBg = text.color === 'green' ? 'bg-green-600' : 'bg-[#4F46E5]';
  const accent = text.color === 'green'
    ? { ring: 'focus:ring-green-500', chipOn: 'bg-green-600 text-white border-green-600', btn: 'bg-green-600 hover:bg-green-700', check: 'text-green-600' }
    : { ring: 'focus:ring-indigo-500', chipOn: 'bg-[#4F46E5] text-white border-[#4F46E5]', btn: 'bg-[#4F46E5] hover:bg-indigo-700', check: 'text-indigo-600' };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-2xl rounded-3xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className={`${headerBg} text-white p-5 flex items-center justify-between shrink-0`}>
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Copy size={15} />
            คัดลอก{text.label}จากวิชาอื่น
          </h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition" aria-label="ปิด">
            <X size={15} />
          </button>
        </div>

        {sourceCourses.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">ยังไม่มีวิชาอื่นที่มี{text.label}ให้คัดลอก</div>
        ) : (
          <>
            <div className="p-5 space-y-4 overflow-y-auto">
              {/* 1. Course */}
              <div className="space-y-1">
                <label htmlFor="copy-src-course" className="block text-xs font-semibold text-slate-700">1. เลือกวิชาต้นทาง</label>
                <select
                  id="copy-src-course"
                  value={courseId}
                  onChange={e => chooseCourse(e.target.value)}
                  className={`w-full text-xs text-slate-900 border border-slate-200 rounded-xl px-3 py-2.5 focus:ring-2 ${accent.ring} focus:outline-none`}
                >
                  {sourceCourses.map(({ course: c, count }) => (
                    <option key={c.course_id} value={c.course_id}>
                      {c.course_code} {c.course_name_th} (ภาค {c.semester_id}/{c.year}) — {count} {text.unit}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Week */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-700">2. เลือกสัปดาห์</p>
                <div className="flex flex-wrap gap-1.5">
                  {([['all', items.length] as const, ...weeks]).map(([w, n]) => (
                    <button
                      key={String(w)}
                      type="button"
                      onClick={() => chooseWeek(w)}
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition ${
                        week === w ? accent.chipOn : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                    >
                      {w === 'all' ? 'ทุกสัปดาห์' : w === 'none' ? 'ไม่ระบุสัปดาห์' : `สัปดาห์ ${w}`}
                      <span className="opacity-70 ml-1">({n})</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Items */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-700">3. เลือกรายการที่จะคัดลอก</p>
                  <button type="button" onClick={toggleAllShown} className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900">
                    {allShownSelected ? <CheckSquare size={13} className={accent.check} /> : <Square size={13} />}
                    {allShownSelected ? 'ไม่เลือกทั้งหมด' : `เลือกทั้งหมด${week === 'all' ? '' : 'ในสัปดาห์นี้'}`}
                  </button>
                </div>
                <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {shown.map(it => (
                    <label key={it.id} className="flex items-start gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={selected.has(it.id)}
                        onChange={() => toggle(it.id)}
                        className={`mt-0.5 w-3.5 h-3.5 shrink-0 ${text.color === 'green' ? 'accent-green-600' : 'accent-indigo-600'}`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold text-slate-800 leading-snug">{it.title}</span>
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          {it.week ? `สัปดาห์ ${it.week}` : 'ไม่ระบุสัปดาห์'}{it.detail ? ` · ${it.detail}` : ''}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* 4. Target week */}
              <div className="space-y-1">
                <label htmlFor="copy-target-week" className="block text-xs font-semibold text-slate-700">4. ใส่ในสัปดาห์ของวิชานี้</label>
                <select
                  id="copy-target-week"
                  value={String(targetWeek)}
                  onChange={e => setTargetWeek(e.target.value === 'same' ? 'same' : Number(e.target.value))}
                  className={`w-full text-xs text-slate-900 border border-slate-200 rounded-xl px-3 py-2.5 focus:ring-2 ${accent.ring} focus:outline-none`}
                >
                  <option value="same">สัปดาห์เดียวกับต้นทาง</option>
                  {Array.from({ length: totalWeeks }, (_, i) => i + 1).map(w => (
                    <option key={w} value={w}>สัปดาห์ {w}</option>
                  ))}
                </select>
                {kind === 'assignments' && (
                  <p className="text-[10px] text-amber-600">วันกำหนดส่งจะคัดลอกตามต้นทาง อย่าลืมแก้ให้ตรงกับภาคการศึกษานี้</p>
                )}
                {kind === 'active_learning' && chosen.some(it => (it.row as ActiveLearning).is_assignment) && (
                  <p className="text-[10px] text-amber-600">กิจกรรมที่มีงานให้ส่งจะคัดลอกวันกำหนดส่งตามต้นทาง อย่าลืมแก้ให้ตรงกับภาคการศึกษานี้</p>
                )}
              </div>

              {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
            </div>

            <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-slate-100 shrink-0">
              <span className="text-[11px] text-slate-500">เลือกแล้ว {chosen.length} {text.unit}</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={onClose} className="text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 font-medium px-4 py-2.5 rounded-xl transition">
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={submit}
                  disabled={!chosen.length || copying}
                  className={`inline-flex items-center gap-1.5 text-xs text-white font-bold px-5 py-2.5 rounded-xl transition disabled:opacity-50 ${accent.btn}`}
                >
                  {copying ? <Loader2 size={13} className="animate-spin" /> : <Copy size={13} />}
                  {copying ? 'กำลังคัดลอก...' : `คัดลอก ${chosen.length} ${text.unit}`}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

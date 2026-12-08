import type { Question, StudentProfile } from '../types';

// The questions table has no author-id column, so a student's account id is appended
// to the ids of the questions they post: q-<time>-<random>~<student uuid>.

const OWNER_SEP = '~';

export const newQuestionId = (studentId?: string | null) => {
  const base = `q-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  return studentId ? `${base}${OWNER_SEP}${studentId}` : base;
};

export const fullName = (s: StudentProfile) => `${s.first_name} ${s.last_name}`.trim();

/** Whether this student posted the question. Older questions carry no owner id,
 *  so for those the poster's name must match the student's name. */
export const isQuestionOwner = (q: Question, student: StudentProfile | null) => {
  if (!student) return false;
  const sep = q.question_id.indexOf(OWNER_SEP);
  if (sep >= 0) return q.question_id.slice(sep + 1) === student.id;
  return q.author_name.trim() === fullName(student);
};

import type { Question, Reply, StudentProfile } from '../types';

// The questions and replies tables have no author-id column, so a student's account
// id is appended to the ids of what they post: q-<time>-<random>~<student uuid>
// (replies: r-...~<student uuid>).

const OWNER_SEP = '~';

const newPostId = (prefix: 'q' | 'r', studentId?: string | null) => {
  const base = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  return studentId ? `${base}${OWNER_SEP}${studentId}` : base;
};

export const newQuestionId = (studentId?: string | null) => newPostId('q', studentId);
export const newReplyId = (studentId?: string | null) => newPostId('r', studentId);

export const fullName = (s: StudentProfile) => `${s.first_name} ${s.last_name}`.trim();

/** Older posts carry no owner id, so for those the poster's name must match the student's name. */
const ownedBy = (id: string, authorName: string, student: StudentProfile | null) => {
  if (!student) return false;
  const sep = id.indexOf(OWNER_SEP);
  if (sep >= 0) return id.slice(sep + 1) === student.id;
  return authorName.trim() === fullName(student);
};

export const isQuestionOwner = (q: Question, student: StudentProfile | null) =>
  ownedBy(q.question_id, q.author_name, student);

/** Instructor replies never belong to a student. */
export const isReplyOwner = (r: Reply, student: StudentProfile | null) =>
  !r.is_instructor && ownedBy(r.reply_id, r.author_name, student);

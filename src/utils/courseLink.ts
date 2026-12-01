// Links that open a course page (optionally a tab and an item on it) in a new browser
// tab, so the page the user came from stays open. The new tab reads the link from the
// address bar: ?course=<id>&tab=<tab>&item=<id>.

export type CourseTab = 'info' | 'materials' | 'assignments' | 'qa' | 'active_learning' | 'reflection' | 'plan';

const TABS: CourseTab[] = ['info', 'materials', 'assignments', 'qa', 'active_learning', 'reflection', 'plan'];

export interface CourseLink {
  courseId: string;
  tab: CourseTab;
  itemId: string | null;
}

export const asCourseTab = (tab?: string | null): CourseTab =>
  TABS.includes(tab as CourseTab) ? (tab as CourseTab) : 'info';

export const courseLinkUrl = (courseId: string, tab?: string, itemId?: string) => {
  const url = new URL(window.location.pathname, window.location.origin);
  url.searchParams.set('course', courseId);
  if (tab) url.searchParams.set('tab', asCourseTab(tab));
  if (itemId) url.searchParams.set('item', itemId);
  return url.toString();
};

export const openCourseInNewTab = (courseId: string, tab?: string, itemId?: string) => {
  const win = window.open(courseLinkUrl(courseId, tab, itemId), '_blank');
  if (win) win.opener = null;
};

/** The course link this page was opened with, if any. */
export const readCourseLink = (): CourseLink | null => {
  const params = new URLSearchParams(window.location.search);
  const courseId = params.get('course');
  if (!courseId) return null;
  return { courseId, tab: asCourseTab(params.get('tab')), itemId: params.get('item') };
};

/** Drop the link from the address bar once it has been opened. */
export const clearCourseLink = () => {
  const url = new URL(window.location.href);
  ['course', 'tab', 'item'].forEach(k => url.searchParams.delete(k));
  window.history.replaceState({}, '', url.toString());
};

import { apiDelete, apiGet, apiPost, apiPostForm, apiPut } from "@/src/shared/api";

export type Group = {
  id: string;
  tenant_id: string;
  name: string;
  grade_level: string | null;
  schedule: string | null;
  members_count: number;
};

export type GroupMemberRow = { id: string; student_user_id: string; name: string | null; mobile: string | null };

/** Course payload — mirrors AcademicsPayloads::coursePayload in the backend exactly. */
export type Course = {
  id: string;
  tenant_id: string;
  title: string;
  description: string | null;
  subject: string | null;
  grade_level: string | null;
  teacher_user_id: string | null;
  pricing_type: "free" | "bundle" | "monthly" | "per_lecture" | string;
  price_cents: number;
  status: "draft" | "published" | "archived" | string;
  sequential_lock: boolean;
  created_at: string | null;
};

export type LessonAsset = {
  id: string;
  tenant_id: string;
  lesson_id: string;
  type: "video" | "file" | "image" | string;
  storage_path: string | null;
  url: string | null;
  duration_seconds: number | null;
};

export type Lesson = {
  id: string;
  tenant_id: string;
  course_id: string;
  unit_id: string;
  title: string;
  type: "video" | "text" | "pdf" | "quiz" | "live" | "link" | string;
  sort: number;
  is_free_preview: boolean;
  /** Present only when the caller may see content (staff / enrolled / preview). */
  locked?: boolean;
  content?: string | null;
  assets?: LessonAsset[];
};

export type CourseUnit = {
  id: string;
  title: string;
  sort: number;
  lessons: Lesson[];
};

/** GET /courses/{id} — meta + structure (lesson titles, no content). */
export type CourseStructure = Course & { units: CourseUnit[] };
/** GET /courses/{id}/content — full content with assets and lock flags. */
export type CourseContent = Course & { units: CourseUnit[] };

export type CourseProgressSummary = { total_lessons: number; completed_lessons: number; percentage: number };
export type LessonProgress = {
  id: string;
  lesson_id: string;
  course_id: string;
  student_user_id: string;
  watched_percentage: number;
  completed_at: string | null;
};
export type CourseProgress = CourseProgressSummary & {
  course_id: string;
  student_user_id: string;
  lessons: LessonProgress[];
};

export type Enrollment = {
  id: string;
  tenant_id?: string;
  course_id: string;
  student_user_id?: string;
  status: string;
  source: string;
  expires_at?: string | null;
  student?: { id: string; name: string; mobile: string } | null;
  course: Course | null;
  progress?: CourseProgressSummary;
};

/** Row of GET /courses/{id}/students — an enrollment plus the student's progress. */
export type CourseStudent = Enrollment & { progress: CourseProgressSummary };

export type AccessCode = {
  id: string;
  code: string;
  max_uses: number;
  used_count?: number;
  expires_at: string | null;
  batch?: string;
  status?: string;
};

export type SignedVideoUrl = { asset_id: string; url: string; expires_at: string; watermark: string };

/** Display helper: price_cents is the single source of truth — always ÷100 for display. */
export function formatPriceCents(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export type ImportRowError = { row: number; name: string | null; mobile: string | null; errors: string[] };
export type ImportPreview = {
  valid_rows: { name: string; mobile: string; grade_level: string | null }[];
  valid_count: number;
  errors: ImportRowError[];
  error_count: number;
  saved: boolean;
};
export type ImportResult = {
  created_users: number;
  linked_existing_users: number;
  enrolled: number;
  skipped_count: number;
  skipped_errors: ImportRowError[];
};

export const fetchGroups = () => apiGet<{ groups: Group[] }>("/academics/groups");
export const fetchGroup = (id: string) => apiGet<{ group: Group & { members: GroupMemberRow[] } }>(`/academics/groups/${id}`);
export const createGroup = (body: { name: string; grade_level?: string; schedule?: string }) =>
  apiPost<{ group: Group }>("/academics/groups", body);
export const updateGroup = (id: string, body: { name?: string; grade_level?: string | null; schedule?: string | null }) =>
  apiPut<{ group: Group }>(`/academics/groups/${id}`, body);
export const deleteGroup = (id: string) => apiDelete<{ deleted: boolean }>(`/academics/groups/${id}`);
export const addGroupMembers = (id: string, studentUserIds: string[]) =>
  apiPost<{ group: Group; added_member_ids: string[] }>(`/academics/groups/${id}/members`, { student_user_ids: studentUserIds });
export const removeGroupMember = (id: string, userId: string) =>
  apiDelete<{ group: Group }>(`/academics/groups/${id}/members/${userId}`);

export const fetchCourses = () => apiGet<{ courses: Course[] }>("/academics/courses");
export const fetchMyCourses = () => apiGet<{ enrollments: Enrollment[] }>("/academics/my-courses");

// --- Courses (Phase 3) -------------------------------------------------------
export type CourseFormBody = {
  title: string;
  description?: string | null;
  subject?: string | null;
  grade_level?: string | null;
  teacher_user_id?: string | null;
  pricing_type?: string;
  price_cents?: number;
  sequential_lock?: boolean;
};

export const fetchCourse = (id: string) => apiGet<{ course: CourseStructure }>(`/academics/courses/${id}`);
export const fetchCourseContent = (id: string) => apiGet<{ course: CourseContent }>(`/academics/courses/${id}/content`);
export const createCourse = (body: CourseFormBody) => apiPost<{ course: Course }>("/academics/courses", body);
export const updateCourse = (id: string, body: Partial<CourseFormBody>) =>
  apiPut<{ course: Course }>(`/academics/courses/${id}`, body);
export const deleteCourse = (id: string) => apiDelete<{ deleted: boolean }>(`/academics/courses/${id}`);
export const publishCourse = (id: string) => apiPost<{ course: Course }>(`/academics/courses/${id}/publish`);
export const archiveCourse = (id: string) => apiPost<{ course: Course }>(`/academics/courses/${id}/archive`);

// --- Units & lessons ---------------------------------------------------------
export const createUnit = (courseId: string, body: { title: string; sort?: number }) =>
  apiPost<{ unit: { id: string; course_id: string; title: string; sort: number } }>(`/academics/courses/${courseId}/units`, body);
export const updateUnit = (unitId: string, body: { title?: string; sort?: number }) =>
  apiPut<{ unit: { id: string; course_id: string; title: string; sort: number } }>(`/academics/units/${unitId}`, body);
export const deleteUnit = (unitId: string) => apiDelete<{ deleted: boolean }>(`/academics/units/${unitId}`);
export const reorderCourse = (courseId: string, body: { units?: string[]; lessons?: string[] }) =>
  apiPost<{ reordered: boolean }>(`/academics/courses/${courseId}/reorder`, body);

export type LessonFormBody = {
  title: string;
  type?: string;
  content?: string | null;
  sort?: number;
  is_free_preview?: boolean;
};
export const createLesson = (unitId: string, body: LessonFormBody) =>
  apiPost<{ lesson: Lesson }>(`/academics/units/${unitId}/lessons`, body);
export const fetchLesson = (lessonId: string) => apiGet<{ lesson: Lesson }>(`/academics/lessons/${lessonId}`);
export const updateLesson = (lessonId: string, body: Partial<LessonFormBody> & { unit_id?: string }) =>
  apiPut<{ lesson: Lesson }>(`/academics/lessons/${lessonId}`, body);
export const deleteLesson = (lessonId: string) => apiDelete<{ deleted: boolean }>(`/academics/lessons/${lessonId}`);

export const addLessonAsset = (
  lessonId: string,
  body: { type: string; url?: string | null; storage_path?: string | null; duration_seconds?: number | null }
) => apiPost<{ asset: LessonAsset }>(`/academics/lessons/${lessonId}/assets`, body);

export const uploadLessonAsset = (lessonId: string, file: File, type = "file", durationSeconds?: number | null) => {
  const form = new FormData();
  form.append("type", type);
  form.append("file", file);
  if (durationSeconds != null) form.append("duration_seconds", String(durationSeconds));
  return apiPostForm<{ asset: LessonAsset }>(`/academics/lessons/${lessonId}/assets`, form);
};

// --- Learning (student) --------------------------------------------------------
export const fetchSignedVideoUrl = (lessonId: string, assetId: string) =>
  apiGet<SignedVideoUrl>(`/academics/lessons/${lessonId}/assets/${assetId}/signed-url`);
export const recordLessonProgress = (lessonId: string, watchedPercentage: number) =>
  apiPost<{ progress: LessonProgress; course_progress: CourseProgressSummary }>(`/academics/lessons/${lessonId}/progress`, {
    watched_percentage: watchedPercentage,
  });
export const completeLesson = (lessonId: string) =>
  apiPost<{ progress: LessonProgress; course_progress: CourseProgressSummary }>(`/academics/lessons/${lessonId}/complete`);
export const fetchCourseProgress = (courseId: string) =>
  apiGet<CourseProgress>(`/academics/courses/${courseId}/progress`);

// --- Enrollments management ----------------------------------------------------
export const fetchCourseStudents = (courseId: string) =>
  apiGet<{ students: CourseStudent[] }>(`/academics/courses/${courseId}/students`);
export const enrollStudentInCourse = (courseId: string, body: { student_user_id: string; expires_at?: string | null }) =>
  apiPost<{ enrollment: Enrollment }>(`/academics/courses/${courseId}/enrollments`, body);
export const enrollGroupInCourse = (courseId: string, body: { group_id: string; expires_at?: string | null }) =>
  apiPost<{ enrolled_count: number; enrollment_ids: string[] }>(`/academics/courses/${courseId}/enrollments/group`, body);
export const cancelEnrollment = (enrollmentId: string) =>
  apiPost<{ enrollment: Enrollment }>(`/academics/enrollments/${enrollmentId}/cancel`);

// --- Access codes ----------------------------------------------------------------
export const generateAccessCodes = (
  courseId: string,
  body: { count?: number; max_uses?: number; expires_at?: string | null }
) => apiPost<{ batch: string; codes: AccessCode[] }>(`/academics/courses/${courseId}/access-codes`, body);
export const fetchAccessCodes = (courseId: string) =>
  apiGet<{ access_codes: AccessCode[] }>(`/academics/courses/${courseId}/access-codes`);
export const disableAccessCode = (accessCodeId: string) =>
  apiPost<{ access_code: { id: string; code: string; status: string } }>(`/academics/access-codes/${accessCodeId}/disable`);
export const redeemAccessCode = (code: string) =>
  apiPost<{ enrollment: Enrollment }>("/academics/access-codes/redeem", { code });

export const importPreview = (csv: string) => apiPost<ImportPreview>("/academics/students/import/preview", { csv });
export const importConfirm = (csv: string) => apiPost<ImportResult>("/academics/students/import/confirm", { csv });

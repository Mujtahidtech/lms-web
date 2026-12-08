import { apiGet, apiPut } from "@/src/shared/api";

export type Profile = {
  id: string;
  name: string;
  mobile: string;
  email: string | null;
  governorate: string | null;
  avatar_url: string | null;
  birth_date: string | null;
  grade_level: string | null;
  student_code: string | null;
  mobile_verified_at: string | null;
};

export type StudentOverview = {
  academic_data?: string;
  overall_percentage?: number | null;
  grade_summary?: { overall_percentage: number | null };
  tenants?: unknown[];
  enrollments?: unknown[];
  course_progress?: Record<string, { course_id: string; course_title: string | null; percentage: number; total_lessons: number; completed_lessons: number }>;
  grades?: unknown[];
  [key: string]: unknown;
};

export const fetchProfile = () => apiGet<{ profile: Profile }>("/profile");
export const updateProfile = (body: Partial<Pick<Profile, "name" | "email" | "governorate" | "avatar_url" | "birth_date" | "grade_level">>) =>
  apiPut<{ profile: Profile }>("/profile", body);
export const fetchStudentOverview = () => apiGet<StudentOverview>("/profile/student-overview");

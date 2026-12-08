import { apiDelete, apiGet, apiPost } from "@/src/shared/api";

/**
 * Guardians API — mirrors app/Modules/Guardians (GuardianController) and the
 * guardian live-attendance endpoint in the Live module exactly.
 *
 * A guardian is linked to students directly (guardian_student), never via a
 * tenant membership, so these endpoints need NO tenant context — except
 * center-approve, where X-Tenant-Id selects the approving center (the shared
 * http client sends the currently selected tenant automatically).
 *
 * Privacy rule (SRS FR-COM-10): there is deliberately NO endpoint exposing a
 * child's chat to a guardian, and this layer has none either.
 *
 * Link flow (GuardianLinkService):
 *  - POST link-requests {student_identifier (mobile | student_code), relation?}
 *    → 201 {link_request, debug_otp?}. For non-minors an OTP goes to the
 *    STUDENT's mobile and the guardian confirms it. For minors NO OTP
 *    completes the link: requires_center_approval = true and a center the
 *    student belongs to must approve via center-approve.
 *  - There is NO listing endpoint for a center's pending link requests —
 *    the center acts on a request id (shared by the guardian/student). This
 *    is a documented backend gap; the UI surfaces the id for that reason.
 */

export type GuardianLink = {
  id: string;
  guardian_user_id: string;
  student_user_id: string;
  relation: string | null;
  created_via: string | null;
  created_at: string | null;
};

export type GuardianStudentInfo = {
  id: string;
  name: string;
  mobile: string;
  avatar_url: string | null;
  grade_level: string | null;
};

export type GuardianChild = {
  link: GuardianLink;
  student: GuardianStudentInfo;
};

export type LinkRequestStatus = "pending" | "approved" | "rejected" | "expired" | "cancelled" | string;

export type GuardianLinkRequest = {
  id: string;
  guardian_user_id: string;
  student_user_id: string;
  student_identifier: string;
  relation: string | null;
  status: LinkRequestStatus;
  requires_center_approval: boolean;
  tenant_id: string | null;
  approved_by: string | null;
  expires_at: string | null;
  responded_at: string | null;
};

/** One finished exam attempt inside the child overview (Assessments data). */
export type ChildGrade = {
  attempt_id: string;
  exam_id: string;
  exam_title: string;
  tenant_id: string;
  course_id: string | null;
  status: string;
  score: number | null;
  total_points: number | null;
  percentage: number | null;
  passed: boolean | null;
  grading_status: "graded" | "pending_manual_grading" | string;
  submitted_at: string | null;
};

export type ChildCourseProgress = {
  course_id: string;
  course_title: string | null;
  tenant_id: string | null;
  total_lessons: number;
  completed_lessons: number;
  percentage: number;
};

export type ChildOverviewTenantCourse = {
  id: string;
  title: string | null;
  subject: string | null;
  status: string | null;
  enrollment_status: string | null;
  progress: ChildCourseProgress | null;
};

export type ChildOverviewTenant = {
  tenant_id: string;
  tenant_name: string | null;
  tenant_type: string | null;
  tenant_status: string | null;
  role: string;
  enrollments: Record<string, unknown>[];
  courses: ChildOverviewTenantCourse[];
};

/** GET /guardians/children/{student}/overview and each row of GET /guardians/portal. */
export type ChildOverview = {
  student: GuardianStudentInfo & {
    birth_date: string | null;
    is_minor: boolean;
  };
  tenants: ChildOverviewTenant[];
  enrollments: Record<string, unknown>[];
  progress: {
    overall_percentage: number | null;
    courses: ChildCourseProgress[];
  };
  grades: ChildGrade[];
  grade_summary: {
    attempts_count: number;
    graded_count: number;
    overall_percentage: number | null;
  };
  academic_data: "available" | "pending_academic_modules" | string;
  last_activity_at: string | null;
};

/** GET /live/guardian/children-attendance — attendance ONLY, never chat/room access. */
export type ChildLiveAttendance = {
  student_user_id: string;
  session_id: string;
  session_title: string | null;
  scheduled_at: string | null;
  joined_at: string;
  left_at: string | null;
  duration_seconds: number | null;
};

export const fetchGuardianChildren = () =>
  apiGet<{ children: GuardianChild[] }>("/guardians/children");

export const fetchGuardianPortal = () =>
  apiGet<{ children: ChildOverview[] }>("/guardians/portal");

export const fetchChildOverview = (studentId: string) =>
  apiGet<ChildOverview>(`/guardians/children/${studentId}/overview`);

export const fetchChildrenLiveAttendance = () =>
  apiGet<{ children_live_attendance: ChildLiveAttendance[] }>("/live/guardian/children-attendance");

export const fetchMyLinkRequests = () =>
  apiGet<{ as_guardian: GuardianLinkRequest[]; as_student: GuardianLinkRequest[] }>("/guardians/link-requests");

export const requestGuardianLink = (body: { student_identifier: string; relation?: "father" | "mother" | "other" }) =>
  apiPost<{ link_request: GuardianLinkRequest; debug_otp?: string }>("/guardians/link-requests", body);

export const confirmGuardianLink = (requestId: string, code: string) =>
  apiPost<{ link: GuardianLink }>(`/guardians/link-requests/${requestId}/confirm`, { code });

/** Student side: approve a pending request addressed to me (non-minors only). */
export const approveGuardianLinkAsStudent = (requestId: string) =>
  apiPost<{ link: GuardianLink }>(`/guardians/link-requests/${requestId}/approve`);

/** Guardian cancels their own pending request, or the student rejects it. */
export const rejectGuardianLinkRequest = (requestId: string) =>
  apiPost<{ link_request: GuardianLinkRequest }>(`/guardians/link-requests/${requestId}/reject`);

/**
 * Center staff (owner/manager of the tenant in X-Tenant-Id) approves a
 * minor's link. Backend gap: no list endpoint exists for the center — the
 * request id must be known (the guardian sees it in their portal).
 */
export const centerApproveGuardianLink = (requestId: string) =>
  apiPost<{ link: GuardianLink }>(`/guardians/link-requests/${requestId}/center-approve`);

/** Either party removes a confirmed link; the guardian loses access at once. */
export const unlinkGuardianChild = (linkId: string) =>
  apiDelete<{ unlinked: boolean }>(`/guardians/links/${linkId}`);

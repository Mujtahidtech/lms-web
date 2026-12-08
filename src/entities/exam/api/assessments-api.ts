import { apiDelete, apiGet, apiPost, apiPut } from "@/src/shared/api";

/**
 * Assessments API — mirrors the backend payloads in
 * app/Modules/Assessments/Http/Controllers/Concerns/AssessmentPayloads.php
 * exactly. All routes live under /assessments (tenant-scoped, Sanctum).
 */

export type QuestionType = "mcq" | "true_false" | "essay";

export type QuestionBank = {
  id: string;
  title: string;
  subject: string | null;
  created_by_user_id: string;
  questions_count: number;
  created_at: string | null;
};

export type QuestionOption = { id: string; body: string; sort: number };

/** Staff view of a question — includes the correct answer. Never shown to a student mid-attempt. */
export type Question = {
  id: string;
  bank_id: string;
  type: QuestionType | string;
  body: string;
  image_url: string | null;
  allow_image_answer: boolean;
  points: number;
  correct_option_id: string | null;
  correct_boolean: boolean | null;
  options?: QuestionOption[];
};

export type QuestionFormBody = {
  type: QuestionType;
  body: string;
  image_url?: string | null;
  allow_image_answer?: boolean;
  points?: number;
  options?: { body: string; sort?: number }[];
  correct_index?: number;
  correct_option_id?: string | null;
  correct_boolean?: boolean | null;
};

export type ExamStatus = "draft" | "published" | string;

export type ExamQuestionItem = Question & {
  exam_question_id: string;
  /** Effective points inside this exam (per-exam override or the question's own points). */
  points: number;
  sort: number;
};

export type Exam = {
  id: string;
  course_id: string | null;
  created_by_user_id?: string;
  title: string;
  description: string | null;
  duration_minutes: number;
  max_attempts: number;
  opens_at: string | null;
  closes_at: string | null;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  passing_percentage: number;
  status: ExamStatus;
  questions_count: number;
  total_points: number;
  created_at: string | null;
  /** Present on staff show / mutation responses. */
  questions?: ExamQuestionItem[];
};

export type ExamFormBody = {
  title: string;
  description?: string | null;
  course_id?: string | null;
  duration_minutes: number;
  max_attempts?: number;
  opens_at?: string | null;
  closes_at?: string | null;
  shuffle_questions?: boolean;
  shuffle_options?: boolean;
  passing_percentage?: number;
  status?: "draft" | "published";
};

export type AttemptAnswerState = {
  id?: string;
  selected_option_id: string | null;
  selected_boolean: boolean | null;
  essay_text: string | null;
  image_url: string | null;
  autosaved_at?: string | null;
};

/** One question inside an attempt payload (frozen order, student-safe). */
export type AttemptQuestion = {
  question_id: string;
  type: QuestionType | string;
  body: string;
  image_url: string | null;
  allow_image_answer: boolean;
  points: number;
  options: { id: string; body: string }[];
  answer: AttemptAnswerState | null;
  // Result-only fields (present once the attempt is finished):
  is_correct?: boolean | null;
  points_awarded?: number | null;
  correct_option_id?: string | null;
  correct_boolean?: boolean | null;
  grader_note?: string | null;
  grading_status?: "graded" | "pending" | "unanswered" | string;
};

export type AttemptResult = {
  score: number | null;
  total_points: number | null;
  percentage: number | null;
  passed: boolean | null;
  passing_percentage: number;
  auto_graded: boolean;
  has_pending_essays: boolean;
};

export type ExamAttempt = {
  id: string;
  exam_id: string;
  student_user_id: string;
  status: "in_progress" | "submitted" | "expired" | "graded" | string;
  started_at: string | null;
  /** The server-side deadline — the ONLY source of truth for the countdown. */
  deadline_at: string | null;
  submitted_at: string | null;
  server_now: string;
  remaining_seconds: number;
  questions: AttemptQuestion[];
  result?: AttemptResult;
};

export type AutosaveResponse = {
  answers: (AttemptAnswerState & { id: string; attempt_id: string; question_id: string })[];
  remaining_seconds: number;
  server_now: string;
};

export type AnswerDraft = {
  question_id: string;
  selected_option_id?: string | null;
  selected_boolean?: boolean | null;
  essay_text?: string | null;
  image_url?: string | null;
};

// --- Question banks & questions ---------------------------------------------
export const fetchBanks = () => apiGet<{ question_banks: QuestionBank[] }>("/assessments/question-banks");
export const createBank = (body: { title: string; subject?: string | null }) =>
  apiPost<{ question_bank: QuestionBank }>("/assessments/question-banks", body);
export const fetchBank = (id: string) =>
  apiGet<{ question_bank: QuestionBank & { questions: Question[] } }>(`/assessments/question-banks/${id}`);
export const updateBank = (id: string, body: { title?: string; subject?: string | null }) =>
  apiPut<{ question_bank: QuestionBank }>(`/assessments/question-banks/${id}`, body);
export const deleteBank = (id: string) => apiDelete<{ deleted: boolean }>(`/assessments/question-banks/${id}`);
export const fetchBankQuestions = (bankId: string) =>
  apiGet<{ questions: Question[] }>(`/assessments/question-banks/${bankId}/questions`);
export const createQuestion = (bankId: string, body: QuestionFormBody) =>
  apiPost<{ question: Question }>(`/assessments/question-banks/${bankId}/questions`, body);
export const updateQuestion = (questionId: string, body: Partial<QuestionFormBody>) =>
  apiPut<{ question: Question }>(`/assessments/questions/${questionId}`, body);
export const deleteQuestion = (questionId: string) =>
  apiDelete<{ deleted: boolean }>(`/assessments/questions/${questionId}`);

// --- Exams --------------------------------------------------------------------
export const fetchExams = () => apiGet<{ exams: Exam[] }>("/assessments/exams");
export const fetchExam = (id: string) => apiGet<{ exam: Exam }>(`/assessments/exams/${id}`);
export const createExam = (body: ExamFormBody) => apiPost<{ exam: Exam }>("/assessments/exams", body);
export const updateExam = (id: string, body: Partial<ExamFormBody>) =>
  apiPut<{ exam: Exam }>(`/assessments/exams/${id}`, body);
export const deleteExam = (id: string) => apiDelete<{ deleted: boolean }>(`/assessments/exams/${id}`);
export const publishExam = (id: string) => apiPost<{ exam: Exam }>(`/assessments/exams/${id}/publish`);
export const attachExamQuestions = (
  examId: string,
  questions: { question_id: string; points?: number | null; sort?: number }[]
) => apiPost<{ exam: Exam }>(`/assessments/exams/${examId}/questions`, { questions });
export const detachExamQuestion = (examId: string, questionId: string) =>
  apiDelete<{ exam: Exam }>(`/assessments/exams/${examId}/questions/${questionId}`);

// --- Attempts (student) ---------------------------------------------------------
export const startAttempt = (examId: string) =>
  apiPost<{ attempt: ExamAttempt }>(`/assessments/exams/${examId}/attempts`);
export const fetchMyAttempts = (examId: string) =>
  apiGet<{ attempts: ExamAttempt[] }>(`/assessments/exams/${examId}/my-attempts`);
export const fetchAttempt = (attemptId: string) =>
  apiGet<{ attempt: ExamAttempt }>(`/assessments/attempts/${attemptId}`);
export const autosaveAnswers = (attemptId: string, answers: AnswerDraft[]) =>
  apiPost<AutosaveResponse>(`/assessments/attempts/${attemptId}/answers`, { answers });
export const submitAttempt = (attemptId: string) =>
  apiPost<{ attempt: ExamAttempt }>(`/assessments/attempts/${attemptId}/submit`);
export const fetchAttemptResult = (attemptId: string) =>
  apiGet<{ attempt: ExamAttempt }>(`/assessments/attempts/${attemptId}/result`);

// --- Grading & reports ------------------------------------------------------------
export type GradingQueueItem = {
  attempt: {
    id: string;
    exam_id: string;
    exam_title: string | null;
    student_user_id: string;
    student_name: string | null;
    status: string;
    submitted_at: string | null;
    score_so_far: number | null;
    total_points: number | null;
  };
  pending_answers: {
    id: string;
    attempt_id: string;
    question_id: string;
    selected_option_id: string | null;
    selected_boolean: boolean | null;
    essay_text: string | null;
    image_url: string | null;
    autosaved_at: string | null;
    is_correct: boolean | null;
    points_awarded: number | null;
    grader_note: string | null;
    question_body: string | null;
    max_points: number | null;
  }[];
};

export const fetchGradingQueue = () => apiGet<{ queue: GradingQueueItem[] }>("/assessments/grading/queue");
export const gradeEssayAnswer = (attemptId: string, answerId: string, body: { points_awarded: number; note?: string | null }) =>
  apiPost<{ answer: unknown; attempt: ExamAttempt }>(`/assessments/attempts/${attemptId}/answers/${answerId}/grade`, body);

export type ExamReport = {
  exam: { id: string; title: string; passing_percentage: number; total_points: number };
  attempts_count: number;
  graded_count: number;
  pending_grading_count: number;
  average_percentage: number | null;
  highest_percentage: number | null;
  lowest_percentage: number | null;
  distribution: Record<"0_49" | "50_64" | "65_79" | "80_89" | "90_100", number>;
  question_analysis: {
    question_id: string;
    type: string;
    body: string;
    points: number;
    answers_count: number;
    graded_count: number;
    correct_count: number;
    correct_percentage: number | null;
    pending_count: number;
  }[];
  students: {
    student_user_id: string;
    student_name: string | null;
    attempt_id: string;
    status: string;
    score: number | null;
    total_points: number | null;
    percentage: number | null;
    passed: boolean | null;
    submitted_at: string | null;
  }[];
};

export const fetchExamResults = (examId: string) =>
  apiGet<{ report: ExamReport }>(`/assessments/exams/${examId}/results`);

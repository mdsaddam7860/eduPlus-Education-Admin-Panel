export type AdminRole = "SUPER_ADMIN" | "STAFF" | "FACULTY";

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
  };
}

export interface SecretField {
  isSet: boolean;
  masked: string | null;
}

export interface PublicConfig {
  branding: {
    instituteName: string;
    institutePhone?: string | null;
    instituteEmail?: string | null;
    instituteAddress?: string | null;
    instituteGstin?: string | null;
    lightLogoUrl: string | null;
    darkLogoUrl: string | null;
    primaryBrandColor: string;
    customDomain: string | null;
    customDomainVerified?: boolean;
    secondaryAccentColor?: string;
  };
  auth: {
    googleLoginEnabled: boolean;
    appleLoginEnabled: boolean;
    phoneOtpEnabled: boolean;
  };
  modules: ModuleToggles;
}

export interface ModuleToggles {
  onlineExamsEnabled: boolean;
  liveClassesZoomEnabled: boolean;
  transportModuleEnabled: boolean;
  focusModeEnabled: boolean;
  gamifiedBadgesEnabled: boolean;
  whatsappRemindersEnabled: boolean;
  weeklyFocusGoalMinutes?: number;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  isActive?: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  admin: AdminUser;
}

export interface DashboardData {
  kpis: {
    activeStudents: { count: number; sparkline: number[] };
    feesCollected: { amountPaise: number; targetPct: number };
    pendingDues: { amountPaise: number; overdueCount: number; sparkline: number[] };
    todayAttendance: { percentage: number; presentCount: number; totalCount: number };
  };
  feeTrends: Array<{
    month: string;
    collectedPaise: number;
    pendingPaise: number;
  }>;
  todayLiveBatches: Array<{
    id: string;
    batchId: string;
    batchName: string;
    type: SessionType;
    subject: string;
    topic: string;
    room?: string | null;
    faculty?: string | null;
    startTime: string;
    endTime: string;
    status: SessionStatus;
  }>;
  upcomingDues: Array<{
    installmentId: string;
    studentId: string;
    studentName: string;
    rollNo: string;
    batchName: string;
    title: string;
    amountPaise: number;
    dueDate: string;
    status: InstallmentStatus;
    receiptId?: string | null;
  }>;
}

export interface GlobalSearchResponse {
  students: Array<{ id: string; name: string; rollNo: string; batchName?: string }>;
  batches: Array<{ id: string; name: string; course: string; academicYear: string }>;
  receipts: Array<{ id: string; receiptNumber: string; studentName: string; amountPaise: number }>;
}

export interface Batch {
  id: string;
  name: string;
  course: string;
  academicYear: string;
  isActive: boolean;
  studentCount?: number;
  createdAt?: string;
}

export type SessionType = "CLASS" | "STUDY_SPRINT" | "TEST";
export type SessionStatus =
  | "SCHEDULED"
  | "LIVE"
  | "ONGOING"
  | "COMPLETED"
  | "CANCELLED"
  | "RESCHEDULED";

export type MeetingProvider = "ZOOM" | "MEET" | "YOUTUBE_LIVE" | "CUSTOM";

export interface ZoomMeetingDetails {
  meetingNumber: string;
  passcode?: string | null;
  joinUrl: string;
  startUrl?: string | null;
  hostEmail?: string | null;
}

export interface BatchSession {
  id: string;
  batchId: string;
  batchName?: string;
  type: SessionType;
  subject: string;
  topic: string;
  room?: string | null;
  faculty?: string | null;
  startTime: string;
  endTime: string;
  status: SessionStatus;
  meetingUrl?: string | null;
  meetingProvider?: MeetingProvider | null;
  meetingNumber?: string | null;
  meetingPasscode?: string | null;
  zoomMeeting?: ZoomMeetingDetails | null;
}

export interface ZoomIntegrationStatus {
  connected: boolean;
  hostEmail?: string | null;
  accountId?: string | null;
  error?: string | null;
  code?: string | null;
}

export interface StudentListItem {
  id: string;
  rollNo: string;
  name: string;
  mobile: string;
  email?: string | null;
  guardianName: string;
  batchId: string;
  batchName?: string;
  batch?: { id: string; name: string };
  language?: string;
  idCardValidTill?: string | null;
  attendancePct?: number;
  pendingDuesPaise?: number;
  isActive?: boolean;
  createdAt?: string;
}

export interface PaginatedResponse<T> {
  total: number;
  page: number;
  limit: number;
  items: T[];
}

export interface Installment {
  id: string;
  studentId: string;
  studentName?: string;
  rollNo?: string;
  batchName?: string;
  student?: { id: string; name: string; rollNo: string; batch?: { name: string } };
  title: string;
  amountPaise: number;
  dueDate: string;
  status: InstallmentStatus;
  paidAt?: string | null;
  receiptId?: string | null;
  receiptNumber?: string | null;
}

export type InstallmentStatus = "PENDING" | "DUE_SOON" | "OVERDUE" | "PAID";
export type PaymentMethod = "UPI" | "CASH" | "CARD" | "BANK_TRANSFER";

export interface Receipt {
  id: string;
  receiptNumber: string;
  installmentId: string;
  studentId: string;
  amountPaise: number;
  method: PaymentMethod;
  paymentId?: string | null;
  issuedAt: string;
}

export type AttendanceStatus = "PRESENT" | "LATE" | "ABSENT" | "EXCUSED";

export interface AttendanceRecord {
  id?: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  status: AttendanceStatus;
  sessionId?: string;
  date?: string;
  subject?: string;
}

export interface ExamSectionResult {
  subject: string;
  score: number;
  maxScore: number;
  correct: number;
  incorrect: number;
  unattempted: number;
}

export interface Exam {
  id: string;
  batchId: string;
  batchName?: string;
  batch?: { id: string; name: string };
  title: string;
  subject: string;
  date: string;
  maxScore: number;
  isPublished: boolean;
  participantCount?: number;
  averagePct?: number;
}

export type BadgeIcon = "sun" | "flame" | "trophy" | "rocket" | "medal";

export interface Badge {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: BadgeIcon;
  awardedCount?: number;
  earnedAt?: string;
}

export interface Student360 {
  profile: StudentListItem & {
    avatarUrl?: string | null;
    totalFocusMinutes?: number;
    weeklyFocusMinutes?: number;
    attendanceSummary?: {
      percentage: number;
      present: number;
      late: number;
      absent: number;
      total: number;
    };
  };
  streak?: {
    currentStreak: number;
    longestStreak: number;
    lastActiveDate?: string | null;
  };
  installments: Installment[];
  receipts: Receipt[];
  recentAttendance: Array<{
    id: string;
    date: string;
    subject: string;
    topic?: string;
    status: AttendanceStatus;
  }>;
  examResults: Array<{
    id: string;
    examId: string;
    examTitle: string;
    subject: string;
    date: string;
    score: number;
    maxScore: number;
    percentage: number;
    rank?: number;
    batchSize?: number;
    sections?: ExamSectionResult[];
  }>;
  badges: Badge[];
}

export type EnquiryStage = "NEW_LEAD" | "CONTACTED" | "DEMO_SCHEDULED" | "ENROLLED" | "DROPPED";

export interface Enquiry {
  id: string;
  studentName: string;
  mobile: string;
  email?: string | null;
  guardianName?: string | null;
  courseInterest: string;
  batchId?: string | null;
  batchName?: string | null;
  source?: string | null;
  notes?: string | null;
  stage: EnquiryStage;
  followUpDate?: string | null;
  createdAt: string;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  category: string;
  priority: "NORMAL" | "URGENT";
  batchId?: string | null;
  batchName?: string | null;
  batch?: { id: string; name: string } | null;
  createdAt: string;
}

export interface BrandingSettings {
  instituteName: string;
  institutePhone: string;
  instituteEmail: string;
  instituteAddress?: string;
  instituteGstin?: string;
  lightLogoUrl: string | null;
  darkLogoUrl: string | null;
  primaryBrandColor: string;
  customDomain: string | null;
  customDomainVerified?: boolean;
  secondaryAccentColor?: string | null;
}

export interface AuthSettings {
  googleLoginEnabled: boolean;
  appleLoginEnabled: boolean;
  phoneOtpEnabled: boolean;
  firebaseApiKey: SecretField;
  firebaseProjectId: string | null;
  googleClientId: string | null;
  appleClientId: string | null;
}

export interface PaymentSettings {
  razorpayMode: "TEST" | "LIVE";
  razorpayKeyId: SecretField;
  razorpayKeySecret: SecretField;
  razorpayWebhookSecret: SecretField;
}

export interface CommunicationSettings {
  smtpHost: string | null;
  smtpPort: number | null;
  smtpSecure: boolean;
  smtpUser: string | null;
  smtpPass: SecretField;
  smtpFromEmail: string | null;
  whatsappEnabled: boolean;
  whatsappPhoneNumberId: string | null;
  whatsappBusinessAccountId: string | null;
  whatsappAccessToken: SecretField;
  smsProvider: string | null;
  smsSenderId: string | null;
  smsDltTemplateId: string | null;
  smsApiKey: SecretField;
}

export interface SystemHealth {
  database: { status: "UP" | "DOWN"; latencyMs: number };
  server: {
    status: "UP" | "DOWN";
    uptimeSeconds: number;
    nodeVersion: string;
    environment: string;
    memoryMb: { rss: number; heapUsed: number };
  };
  cronJobs: Array<{
    jobName: string;
    schedule: string;
    status: string;
    lastRunAt: string | null;
    nextRunAt: string | null;
    lastDurationMs: number | null;
    lastError: string | null;
  }>;
}

export interface LiveClassSettings {
  liveClassesZoomEnabled: boolean;
  zoomAccountId: string | null;
  zoomClientId: string | null;
  zoomClientSecret: SecretField;
}

export interface StudyMaterial {
  id: string;
  title: string;
  subject: string;
  topic?: string | null;
  batchId: string | null;
  batchName?: string | null;
  batch?: { id: string; name: string } | null;
  fileName: string;
  mimeType?: string;
  fileSizeBytes: number;
  uploadedByName?: string | null;
  uploadedBy?: { id: string; name: string } | null;
  createdAt: string;
}

export type VideoProvider = "YOUTUBE" | "VIMEO" | "S3" | "CUSTOM";

export interface VideoLecture {
  id: string;
  batchId: string | null;
  batchName?: string | null;
  batch?: { id: string; name: string } | null;
  subject: string;
  topic?: string | null;
  title: string;
  videoProvider: VideoProvider;
  videoUrl: string;
  thumbnailUrl?: string | null;
  durationSeconds?: number | null;
  isPublished: boolean;
  createdAt: string;
}

export interface GateVerifyResponse {
  valid?: boolean;
  student: {
    id: string;
    name: string;
    rollNo: string;
    photoUrl?: string | null;
    avatarUrl?: string | null;
    batchName?: string | null;
    batch?: { id: string; name: string } | null;
    validTill?: string | null;
    idCardValidTill?: string | null;
  };
  hasOverdueFee: boolean;
  overdueAmountPaise?: number;
  overdueCount?: number;
  verifiedAt?: string;
  message?: string;
}

export type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface LeaveRequest {
  id: string;
  studentId: string;
  studentName?: string;
  rollNo?: string;
  batchName?: string;
  student?: { id: string; name: string; rollNo: string; batch?: { name: string } };
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  adminRemark?: string | null;
  createdAt: string;
}

export type DoubtStatus = "OPEN" | "ANSWERED" | "CLOSED";

export interface DoubtReply {
  id: string;
  message: string;
  authorName?: string;
  authorRole?: string;
  isFaculty?: boolean;
  createdAt: string;
}

export interface Doubt {
  id: string;
  studentId: string;
  studentName?: string;
  rollNo?: string;
  batchId?: string | null;
  batchName?: string | null;
  student?: { id: string; name: string; rollNo: string; batch?: { id: string; name: string } };
  subject: string;
  topic?: string | null;
  title?: string;
  question: string;
  attachmentUrl?: string | null;
  status: DoubtStatus;
  replies?: DoubtReply[];
  replyCount?: number;
  createdAt: string;
}

export interface Assignment {
  id: string;
  batchId: string | null;
  batchName?: string | null;
  batch?: { id: string; name: string } | null;
  subject: string;
  title: string;
  description?: string | null;
  dueDate: string;
  maxScore: number;
  submissionCount?: number;
  createdAt: string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName?: string;
  rollNo?: string;
  student?: { id: string; name: string; rollNo: string };
  submissionUrl?: string | null;
  attachmentUrl?: string | null;
  notes?: string | null;
  submittedAt: string;
  score?: number | null;
  feedback?: string | null;
  gradedAt?: string | null;
}

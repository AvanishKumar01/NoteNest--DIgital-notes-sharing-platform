export type UserRole = 'student' | 'cr' | 'admin';

export type AuthPortalMode = 'contributor' | 'reviewer';

export type NoteStatus = 'pending' | 'approved' | 'rejected';

export type NavigationSection =
  | 'browse'
  | 'upload'
  | 'library'
  | 'review'
  | 'admin'
  | 'details';

export interface StudentProfile {
  id: string;
  name: string;
  email: string;
  course: string;
  semester: number;
  section: string;
  isConfigured: boolean;
}

export interface CrAssignment {
  id: string;
  crName: string;
  crEmail: string;
  crEmailKey: string;
  course: string;
  semester: number;
  section: string;
  assignedBy: string;
}

export interface RegisteredUserRecord {
  uid: string;
  name: string;
  email: string;
  course: string;
  semester: number;
  section: string;
  isConfigured: boolean;
  createdAt: string;
}

export interface NoteSummary {
  overview: string;
  keyTopics: string[];
  examFocus: string[];
  sourceType: 'pdf' | 'metadata';
  generatedAt: string;
}

export interface AcademicNote {
  id: string;
  title: string;
  subject: string;
  subjectCode: string;
  course: string;
  semester: number;
  section: string;
  unit: number;
  description: string;
  fileName: string;
  fileSizeKb: number;
  pageCount: number;
  storageMode: 'storage' | 'firestore';
  storagePath?: string;
  fileUrl?: string;
  authorId: string;
  authorName: string;
  authorCourse: string;
  status: NoteStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedByUid?: string;
  reviewedAt?: string;
  createdAt: string;
  downloadCount: number;
  aiSummary?: NoteSummary;
}

export interface UploadNoteInput {
  title: string;
  subject: string;
  subjectCode: string;
  course: string;
  semester: number;
  section: string;
  unit: number;
  description: string;
  file: File;
}

export interface BookmarkRecord {
  id: string;
  userId: string;
  noteId: string;
  createdAt: string;
}

export interface ReportRecord {
  id: string;
  noteId: string;
  noteTitle: string;
  noteCourse: string;
  noteSemester: number;
  noteSection: string;
  reportedByUid: string;
  reportedByName: string;
  reason: string;
  details?: string;
  createdAt: string;
  resolved: boolean;
  resolvedBy?: string;
}

export interface NoteFilterState {
  query: string;
  semester: number | 'all';
  section: string | 'all';
  unit: number | 'all';
}

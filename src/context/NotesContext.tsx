import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  emailToKey,
  googleProvider,
  handleFirestoreError,
  storage,
} from '../lib/firebase';
import type {
  AcademicNote,
  AuthPortalMode,
  CrAssignment,
  NoteSummary,
  ReportRecord,
  StudentProfile,
  UploadNoteInput,
  UserRole,
} from '../types/note';
import {
  fetchPdfBase64ForSummary,
  fetchPdfBlobFromCloud,
} from '../utils/cloudPdfStorage';
import { sanitizePdfFileName, triggerNoteDownload } from '../utils/pdfHelper';
import { savePdfBlob } from '../utils/storageDb';

const BINARY_CHUNK_BYTES = 360 * 1024;
let storageBucketAvailable: boolean | null = null;

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning';
}

export interface ContributorSignupInput {
  name: string;
  email: string;
  password: string;
  course: string;
  semester: number;
  section: string;
}

interface PendingSignupProfile {
  name: string;
  course: string;
  semester: number;
  section: string;
}

interface NotesContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  needsEmailVerification: boolean;
  authPortalMode: AuthPortalMode;
  authError: string | null;
  authNotice: string | null;
  isSigningIn: boolean;
  activeRole: UserRole;
  studentProfile: StudentProfile;
  crAssignments: CrAssignment[];
  activeCr: CrAssignment | null;
  notes: AcademicNote[];
  bookmarkedIds: string[];
  reports: ReportRecord[];
  isProfileModalOpen: boolean;
  currentUserName: string;
  currentUserId: string;
  toast: ToastMessage | null;
  dismissToast: () => void;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  setAuthPortalMode: (mode: AuthPortalMode) => void;
  clearAuthError: () => void;
  clearAuthNotice: () => void;
  signInWithGoogle: (portalMode: AuthPortalMode) => Promise<void>;
  signInContributorEmail: (email: string, password: string) => Promise<void>;
  signUpContributorEmail: (input: ContributorSignupInput) => Promise<void>;
  signInReviewerEmail: (email: string, password: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<void>;
  logout: () => Promise<void>;
  openProfileModal: () => void;
  closeProfileModal: () => void;
  updateStudentProfile: (
    profile: Omit<StudentProfile, 'id' | 'email' | 'isConfigured'>,
  ) => Promise<void>;
  addCrAssignment: (
    assignment: Omit<CrAssignment, 'id' | 'crEmailKey' | 'assignedBy'>,
  ) => Promise<void>;
  updateCrAssignment: (
    id: string,
    patch: Partial<Omit<CrAssignment, 'id' | 'crEmailKey' | 'assignedBy'>>,
  ) => Promise<void>;
  removeCrAssignment: (id: string) => Promise<void>;
  uploadNote: (input: UploadNoteInput) => Promise<AcademicNote>;
  updateMyNote: (
    noteId: string,
    patch: {
      title: string;
      subject: string;
      subjectCode: string;
      course: string;
      semester: number;
      section: string;
      unit: number;
      description: string;
    },
  ) => Promise<void>;
  deleteMyNote: (noteId: string) => Promise<void>;
  toggleBookmark: (noteId: string) => Promise<void>;
  downloadNote: (noteId: string) => Promise<void>;
  submitReport: (noteId: string, reason: string, details?: string) => Promise<void>;
  resolveReport: (reportId: string) => Promise<void>;
  approveNote: (noteId: string) => Promise<void>;
  rejectNote: (noteId: string, reason: string) => Promise<void>;
  generateNoteSummary: (noteId: string) => Promise<NoteSummary>;
}

const NotesContext = createContext<NotesContextValue | null>(null);

function formatFirestoreDate(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString().slice(0, 10);
  }
  if (typeof value === 'string' && value.length > 0) {
    return value.slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const sliceSize = 0x8000;
  for (let i = 0; i < bytes.length; i += sliceSize) {
    const slice = bytes.subarray(i, i + sliceSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function mapDocToNote(
  id: string,
  data: Record<string, unknown>,
): AcademicNote {
  return {
    id,
    title: String(data.title ?? ''),
    subject: String(data.subject ?? ''),
    subjectCode: String(data.subjectCode ?? 'GLA-CORE'),
    course: String(data.course ?? 'B.Tech CSE'),
    semester: Number(data.semester ?? 1),
    section: String(data.section ?? 'A'),
    unit: Number(data.unit ?? 1),
    description: String(data.description ?? ''),
    fileName: String(data.fileName ?? 'notes.pdf'),
    fileSizeKb: Number(data.fileSizeKb ?? 1),
    pageCount: Number(data.pageCount ?? 1),
    storageMode: data.storageMode === 'storage' ? 'storage' : 'firestore',
    storagePath:
      typeof data.storagePath === 'string' ? data.storagePath : undefined,
    fileUrl: typeof data.fileUrl === 'string' ? data.fileUrl : undefined,
    authorId: String(data.authorId ?? ''),
    authorName: String(data.authorName ?? 'Student Contributor'),
    authorCourse: String(data.authorCourse ?? ''),
    status:
      data.status === 'approved' || data.status === 'rejected'
        ? data.status
        : 'pending',
    rejectionReason:
      typeof data.rejectionReason === 'string'
        ? data.rejectionReason
        : undefined,
    reviewedBy:
      typeof data.reviewedBy === 'string' ? data.reviewedBy : undefined,
    reviewedByUid:
      typeof data.reviewedByUid === 'string' ? data.reviewedByUid : undefined,
    reviewedAt:
      typeof data.reviewedAt === 'string' ? data.reviewedAt : undefined,
    createdAt: formatFirestoreDate(data.createdAt),
    downloadCount: Number(data.downloadCount ?? 0),
    aiSummary:
      data.aiSummary && typeof data.aiSummary === 'object'
        ? (data.aiSummary as NoteSummary)
        : undefined,
  };
}

export function isNoteInCrScope(
  note: AcademicNote,
  cr: CrAssignment | null,
): boolean {
  if (!cr) return false;
  return (
    note.course === cr.course &&
    note.semester === cr.semester &&
    note.section === cr.section
  );
}

function getInitialPortalMode(): AuthPortalMode {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('portal') === 'reviewer' ? 'reviewer' : 'contributor';
  } catch {
    return 'contributor';
  }
}

function getFriendlyAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err && 'code' in err
      ? String((err as { code: string }).code)
      : '';

  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in popup was closed before completing login. Please try again.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'Previous sign-in window was cancelled. Please click Sign In again.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the Google sign-in popup. Please allow popups for this site or sign in with Email & Password below.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host =
      typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Google Sign-In is not authorized for "${host}" in Firebase Console yet (Authentication -> Settings -> Authorized domains). You can sign in using Email & Password below or add this domain in Firebase Console.`;
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method -> Email/Password). Use "Continue with Google" or enable Email/Password in Firebase Console.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Switch to Sign In instead.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/weak-password') {
    return 'Password should be at least 6 characters long.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many login or verification attempts. Please wait a minute and try again.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while connecting to Firebase. Please check your internet connection and try again.';
  }
  if (code === 'auth/user-disabled') {
    return 'This account has been disabled. Please contact the platform Admin.';
  }
  return err instanceof Error ? err.message : 'Authentication failed.';
}

export function NotesProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authPortalMode, setAuthPortalModeState] = useState<AuthPortalMode>(
    () => getInitialPortalMode(),
  );
  const authPortalRef = useRef<AuthPortalMode>(authPortalMode);
  const pendingSignupRef = useRef<PendingSignupProfile | null>(null);
  const manualAuthInFlightRef = useRef(false);

  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [activeRole, setActiveRole] = useState<UserRole>('student');
  const [activeCr, setActiveCr] = useState<CrAssignment | null>(null);

  const [studentProfile, setStudentProfile] = useState<StudentProfile>({
    id: '',
    name: '',
    email: '',
    course: 'B.Tech CSE',
    semester: 4,
    section: 'A',
    isConfigured: false,
  });

  const [approvedNotes, setApprovedNotes] = useState<AcademicNote[]>([]);
  const [myNotes, setMyNotes] = useState<AcademicNote[]>([]);
  const [reviewNotes, setReviewNotes] = useState<AcademicNote[]>([]);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [crAssignments, setCrAssignments] = useState<CrAssignment[]>([]);

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const setAuthPortalMode = useCallback((mode: AuthPortalMode) => {
    authPortalRef.current = mode;
    setAuthPortalModeState(mode);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const url = new URL(window.location.href);
      if (mode === 'reviewer') {
        url.searchParams.set('portal', 'reviewer');
      } else {
        url.searchParams.delete('portal');
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history restriction
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);
  const clearAuthNotice = useCallback(() => setAuthNotice(null), []);

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      const id = Date.now();
      setToast({ id, text, tone });
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3800);
    },
    [],
  );

  const dismissToast = useCallback(() => setToast(null), []);

  const resetUserSessionState = useCallback(() => {
    setActiveRole('student');
    setActiveCr(null);
    setApprovedNotes([]);
    setMyNotes([]);
    setReviewNotes([]);
    setBookmarkedIds([]);
    setReports([]);
    setCrAssignments([]);
    setStudentProfile({
      id: '',
      name: '',
      email: '',
      course: 'B.Tech CSE',
      semester: 4,
      section: 'A',
      isConfigured: false,
    });
  }, []);

  const resolveAuthenticatedUser = useCallback(
    async (user: User | null, portalMode: AuthPortalMode) => {
      if (!user) {
        setFirebaseUser(null);
        resetUserSessionState();
        setAuthReady(true);
        return;
      }

      if (!user.emailVerified) {
        setFirebaseUser(user);
        resetUserSessionState();
        setAuthReady(true);
        return;
      }

      const email = (user.email ?? '').trim().toLowerCase();
      const emailKey = emailToKey(email);

      try {
        // 1. Resolve authoritative role from Firestore rules sources
        let resolvedRole: UserRole = 'student';
        let resolvedCr: CrAssignment | null = null;

        if (email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
          resolvedRole = 'admin';
        } else {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', user.uid));
            if (adminSnap.exists()) {
              resolvedRole = 'admin';
            }
          } catch {
            // Not an admin
          }
        }

        if (resolvedRole !== 'admin' && emailKey.length >= 3) {
          try {
            const reviewerSnap = await getDoc(
              doc(db, 'reviewerAccess', emailKey),
            );
            if (reviewerSnap.exists()) {
              const rData = reviewerSnap.data() as {
                assignmentId?: string;
                crName?: string;
                crEmail?: string;
                course?: string;
                semester?: number;
                section?: string;
                active?: boolean;
              };
              if (rData.active === true) {
                resolvedRole = 'cr';
                resolvedCr = {
                  id: String(rData.assignmentId ?? emailKey),
                  crName: String(rData.crName ?? user.displayName ?? 'Class Rep'),
                  crEmail: String(rData.crEmail ?? email),
                  crEmailKey: emailKey,
                  course: String(rData.course ?? 'B.Tech CSE'),
                  semester: Number(rData.semester ?? 4),
                  section: String(rData.section ?? 'A'),
                  assignedBy: 'admin',
                };
              }
            }
          } catch {
            // Not an authorized CR
          }
        }

        // Enforce dedicated Reviewer portal check: normal students are strictly denied
        if (portalMode === 'reviewer' && resolvedRole === 'student') {
          await signOut(auth);
          setFirebaseUser(null);
          resetUserSessionState();
          setAuthError(
            `Access Denied: ${email || 'This account'} is not authorized as a Class Representative or Admin. Please use the Student Contributor Login instead.`,
          );
          setAuthReady(true);
          return;
        }

        // 2. Ensure /users/{uid} and /users/{uid}/private/info exist
        const userRef = doc(db, 'users', user.uid);
        const privateRef = doc(db, 'users', user.uid, 'private', 'info');
        let userSnap;
        try {
          userSnap = await getDoc(userRef);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        }

        if (!userSnap.exists()) {
          const pending = pendingSignupRef.current;
          const fallbackName = email.split('@')[0] || 'GLA Student';
          const rawName =
            pending?.name.trim() || user.displayName?.trim() || fallbackName;
          const initialName =
            rawName.length >= 2 ? rawName.slice(0, 100) : `${rawName} GLA`;
          const initialCourse = pending?.course ?? 'B.Tech CSE';
          const initialSemester = pending?.semester ?? 4;
          const initialSection = pending?.section ?? 'A';
          const isConfigured = Boolean(pending);
          pendingSignupRef.current = null;

          const batch = writeBatch(db);
          batch.set(userRef, {
            uid: user.uid,
            name: initialName,
            course: initialCourse,
            semester: initialSemester,
            section: initialSection,
            isConfigured,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(privateRef, {
            uid: user.uid,
            email,
            updatedAt: serverTimestamp(),
          });

          try {
            await batch.commit();
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
          }

          setStudentProfile({
            id: user.uid,
            name: initialName,
            email,
            course: initialCourse,
            semester: initialSemester,
            section: initialSection,
            isConfigured,
          });
        } else {
          const uData = userSnap.data() as {
            name?: string;
            course?: string;
            semester?: number;
            section?: string;
            isConfigured?: boolean;
          };
          setStudentProfile({
            id: user.uid,
            name: String(uData.name ?? user.displayName ?? 'GLA Student'),
            email,
            course: String(uData.course ?? 'B.Tech CSE'),
            semester: Number(uData.semester ?? 4),
            section: String(uData.section ?? 'A'),
            isConfigured: Boolean(uData.isConfigured),
          });
        }

        setActiveRole(resolvedRole);
        setActiveCr(resolvedCr);
        setFirebaseUser(user);
        setAuthError(null);
        setAuthNotice(null);
      } catch (err) {
        // Sign out cleanly if profile/role bootstrap failed so user isn't half-signed-in
        await signOut(auth).catch(() => undefined);
        setFirebaseUser(null);
        resetUserSessionState();
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Failed to initialize your NoteNest account.',
        );
      } finally {
        setAuthReady(true);
      }
    },
    [resetUserSessionState],
  );

  // Auth listener + role verification + user profile bootstrap
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (manualAuthInFlightRef.current) {
        return;
      }
      await resolveAuthenticatedUser(user, authPortalRef.current);
    });

    return () => unsubscribe();
  }, [resolveAuthenticatedUser]);

  const uid = firebaseUser?.emailVerified ? firebaseUser.uid : null;

  // Live Firestore subscriptions strictly gated on verified authentication
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubscribers: Unsubscribe[] = [];

    // 1. Approved notes catalog (visible to all verified users)
    const approvedQuery = query(
      collection(db, 'notes'),
      where('status', '==', 'approved'),
      limit(100),
    );
    unsubscribers.push(
      onSnapshot(
        approvedQuery,
        (snapshot) => {
          setApprovedNotes(
            snapshot.docs.map((d) =>
              mapDocToNote(d.id, d.data() as Record<string, unknown>),
            ),
          );
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'notes/approved');
        },
      ),
    );

    // 2. User's own uploaded notes (pending, approved, rejected)
    const myNotesQuery = query(
      collection(db, 'notes'),
      where('authorId', '==', uid),
      limit(50),
    );
    unsubscribers.push(
      onSnapshot(
        myNotesQuery,
        (snapshot) => {
          setMyNotes(
            snapshot.docs.map((d) =>
              mapDocToNote(d.id, d.data() as Record<string, unknown>),
            ),
          );
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, `notes/author/${uid}`);
        },
      ),
    );

    // 3. Private per-user bookmarks
    const bookmarksQuery = query(
      collection(db, 'users', uid, 'bookmarks'),
      limit(100),
    );
    unsubscribers.push(
      onSnapshot(
        bookmarksQuery,
        (snapshot) => {
          setBookmarkedIds(snapshot.docs.map((d) => d.id));
        },
        (error) => {
          handleFirestoreError(
            error,
            OperationType.LIST,
            `users/${uid}/bookmarks`,
          );
        },
      ),
    );

    // 4. Role-scoped moderation queue & reports
    if (activeRole === 'admin') {
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'notes'), limit(150)),
          (snapshot) => {
            setReviewNotes(
              snapshot.docs.map((d) =>
                mapDocToNote(d.id, d.data() as Record<string, unknown>),
              ),
            );
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, 'notes/admin');
          },
        ),
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'reports'), limit(100)),
          (snapshot) => {
            setReports(
              snapshot.docs.map((d) => {
                const r = d.data() as Record<string, unknown>;
                return {
                  id: d.id,
                  noteId: String(r.noteId ?? ''),
                  noteTitle: String(r.noteTitle ?? ''),
                  noteCourse: String(r.noteCourse ?? 'B.Tech CSE'),
                  noteSemester: Number(r.noteSemester ?? 1),
                  noteSection: String(r.noteSection ?? 'A'),
                  reportedByUid: String(r.reportedByUid ?? ''),
                  reportedByName: String(r.reportedByName ?? 'Student'),
                  reason: String(r.reason ?? ''),
                  details:
                    typeof r.details === 'string' ? r.details : undefined,
                  createdAt: formatFirestoreDate(r.createdAt),
                  resolved: Boolean(r.resolved),
                  resolvedBy:
                    typeof r.resolvedBy === 'string' ? r.resolvedBy : undefined,
                };
              }),
            );
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, 'reports/admin');
          },
        ),
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'crAssignments'), limit(100)),
          (snapshot) => {
            setCrAssignments(
              snapshot.docs.map((d) => {
                const c = d.data() as Record<string, unknown>;
                return {
                  id: d.id,
                  crName: String(c.crName ?? ''),
                  crEmail: String(c.crEmail ?? ''),
                  crEmailKey: String(c.crEmailKey ?? ''),
                  course: String(c.course ?? 'B.Tech CSE'),
                  semester: Number(c.semester ?? 4),
                  section: String(c.section ?? 'A'),
                  assignedBy: String(c.assignedBy ?? ''),
                };
              }),
            );
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, 'crAssignments');
          },
        ),
      );
    } else if (activeRole === 'cr' && activeCr) {
      unsubscribers.push(
        onSnapshot(
          query(
            collection(db, 'notes'),
            where('course', '==', activeCr.course),
            where('semester', '==', activeCr.semester),
            where('section', '==', activeCr.section),
            limit(100),
          ),
          (snapshot) => {
            setReviewNotes(
              snapshot.docs.map((d) =>
                mapDocToNote(d.id, d.data() as Record<string, unknown>),
              ),
            );
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, 'notes/cr-scope');
          },
        ),
      );

      unsubscribers.push(
        onSnapshot(
          query(
            collection(db, 'reports'),
            where('noteCourse', '==', activeCr.course),
            where('noteSemester', '==', activeCr.semester),
            where('noteSection', '==', activeCr.section),
            limit(100),
          ),
          (snapshot) => {
            setReports(
              snapshot.docs.map((d) => {
                const r = d.data() as Record<string, unknown>;
                return {
                  id: d.id,
                  noteId: String(r.noteId ?? ''),
                  noteTitle: String(r.noteTitle ?? ''),
                  noteCourse: String(r.noteCourse ?? ''),
                  noteSemester: Number(r.noteSemester ?? 1),
                  noteSection: String(r.noteSection ?? 'A'),
                  reportedByUid: String(r.reportedByUid ?? ''),
                  reportedByName: String(r.reportedByName ?? 'Student'),
                  reason: String(r.reason ?? ''),
                  details:
                    typeof r.details === 'string' ? r.details : undefined,
                  createdAt: formatFirestoreDate(r.createdAt),
                  resolved: Boolean(r.resolved),
                  resolvedBy:
                    typeof r.resolvedBy === 'string' ? r.resolvedBy : undefined,
                };
              }),
            );
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, 'reports/cr-scope');
          },
        ),
      );
      setCrAssignments([activeCr]);
    } else {
      // Student sees only reports they submitted
      unsubscribers.push(
        onSnapshot(
          query(
            collection(db, 'reports'),
            where('reportedByUid', '==', uid),
            limit(50),
          ),
          (snapshot) => {
            setReports(
              snapshot.docs.map((d) => {
                const r = d.data() as Record<string, unknown>;
                return {
                  id: d.id,
                  noteId: String(r.noteId ?? ''),
                  noteTitle: String(r.noteTitle ?? ''),
                  noteCourse: String(r.noteCourse ?? ''),
                  noteSemester: Number(r.noteSemester ?? 1),
                  noteSection: String(r.noteSection ?? 'A'),
                  reportedByUid: String(r.reportedByUid ?? ''),
                  reportedByName: String(r.reportedByName ?? 'Student'),
                  reason: String(r.reason ?? ''),
                  details:
                    typeof r.details === 'string' ? r.details : undefined,
                  createdAt: formatFirestoreDate(r.createdAt),
                  resolved: Boolean(r.resolved),
                  resolvedBy:
                    typeof r.resolvedBy === 'string' ? r.resolvedBy : undefined,
                };
              }),
            );
          },
          (error) => {
            handleFirestoreError(
              error,
              OperationType.LIST,
              `reports/user/${uid}`,
            );
          },
        ),
      );
      setReviewNotes([]);
      setCrAssignments([]);
    }

    return () => {
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [authReady, uid, activeRole, activeCr]);

  const notes = useMemo(() => {
    const map = new Map<string, AcademicNote>();
    for (const item of approvedNotes) map.set(item.id, item);
    for (const item of myNotes) map.set(item.id, item);
    for (const item of reviewNotes) map.set(item.id, item);
    return Array.from(map.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
  }, [approvedNotes, myNotes, reviewNotes]);

  const needsEmailVerification = Boolean(
    firebaseUser && !firebaseUser.emailVerified,
  );

  const currentUserName = useMemo(() => {
    if (activeRole === 'admin') return studentProfile.name || 'Platform Admin';
    if (activeRole === 'cr' && activeCr) return `${activeCr.crName} (CR)`;
    return studentProfile.name || 'Student Contributor';
  }, [activeRole, activeCr, studentProfile.name]);

  const signInWithGoogle = useCallback(
    async (portalMode: AuthPortalMode) => {
      authPortalRef.current = portalMode;
      setAuthPortalModeState(portalMode);
      setAuthError(null);
      setAuthNotice(null);
      setIsSigningIn(true);
      manualAuthInFlightRef.current = true;
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        await resolveAuthenticatedUser(cred.user, portalMode);
      } catch (err) {
        setAuthError(getFriendlyAuthError(err));
      } finally {
        manualAuthInFlightRef.current = false;
        setIsSigningIn(false);
      }
    },
    [resolveAuthenticatedUser],
  );

  const signInContributorEmail = useCallback(
    async (email: string, password: string) => {
      authPortalRef.current = 'contributor';
      setAuthPortalModeState('contributor');
      setAuthError(null);
      setAuthNotice(null);
      setIsSigningIn(true);
      manualAuthInFlightRef.current = true;
      try {
        const cred = await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password,
        );
        await resolveAuthenticatedUser(cred.user, 'contributor');
        if (!cred.user.emailVerified) {
          setAuthNotice(
            'Your email address is not verified yet. Please click the verification link in your inbox, or resend it below.',
          );
        }
      } catch (err) {
        setAuthError(getFriendlyAuthError(err));
      } finally {
        manualAuthInFlightRef.current = false;
        setIsSigningIn(false);
      }
    },
    [resolveAuthenticatedUser],
  );

  const signUpContributorEmail = useCallback(
    async (input: ContributorSignupInput) => {
      authPortalRef.current = 'contributor';
      setAuthPortalModeState('contributor');
      setAuthError(null);
      setAuthNotice(null);
      setIsSigningIn(true);
      manualAuthInFlightRef.current = true;
      pendingSignupRef.current = {
        name: input.name.trim(),
        course: input.course,
        semester: input.semester,
        section: input.section,
      };
      try {
        const cred = await createUserWithEmailAndPassword(
          auth,
          input.email.trim(),
          input.password,
        );
        await updateProfile(cred.user, { displayName: input.name.trim() });
        await sendEmailVerification(cred.user);
        await resolveAuthenticatedUser(cred.user, 'contributor');
        setAuthNotice(
          'Account created! Open the verification link sent to your email (check Spam/Junk too), then click "I Have Verified — Continue".',
        );
      } catch (err) {
        pendingSignupRef.current = null;
        setAuthError(getFriendlyAuthError(err));
      } finally {
        manualAuthInFlightRef.current = false;
        setIsSigningIn(false);
      }
    },
    [resolveAuthenticatedUser],
  );

  const signInReviewerEmail = useCallback(
    async (email: string, password: string) => {
      authPortalRef.current = 'reviewer';
      setAuthPortalModeState('reviewer');
      setAuthError(null);
      setAuthNotice(null);
      setIsSigningIn(true);
      manualAuthInFlightRef.current = true;
      try {
        const cred = await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password,
        );
        await resolveAuthenticatedUser(cred.user, 'reviewer');
        if (!cred.user.emailVerified) {
          setAuthNotice(
            'Please verify your reviewer email address first using the link sent to your inbox, then click "I Have Verified — Continue".',
          );
        }
      } catch (err) {
        setAuthError(getFriendlyAuthError(err));
      } finally {
        manualAuthInFlightRef.current = false;
        setIsSigningIn(false);
      }
    },
    [resolveAuthenticatedUser],
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    setAuthNotice(null);
    setIsSigningIn(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setAuthNotice(
        `Verification link re-sent to ${auth.currentUser.email ?? 'your email'}. Please check your inbox and Spam folder.`,
      );
    } catch (err) {
      setAuthError(getFriendlyAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const refreshVerificationStatus = useCallback(async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    setAuthNotice(null);
    setIsSigningIn(true);
    manualAuthInFlightRef.current = true;
    try {
      await reload(auth.currentUser);
      if (auth.currentUser.emailVerified) {
        await auth.currentUser.getIdToken(true);
        await resolveAuthenticatedUser(
          auth.currentUser,
          authPortalRef.current,
        );
      } else {
        setAuthError(
          'Email is not verified yet. Please click the verification link in your inbox, then click "I Have Verified — Continue" again.',
        );
      }
    } catch (err) {
      setAuthError(getFriendlyAuthError(err));
    } finally {
      manualAuthInFlightRef.current = false;
      setIsSigningIn(false);
    }
  }, [resolveAuthenticatedUser]);

  const logout = useCallback(async () => {
    await signOut(auth);
    resetUserSessionState();
    setAuthError(null);
    setAuthNotice(null);
    showToast('Signed out securely', 'info');
  }, [resetUserSessionState, showToast]);

  const openProfileModal = useCallback(() => setIsProfileModalOpen(true), []);
  const closeProfileModal = useCallback(() => setIsProfileModalOpen(false), []);

  const updateStudentProfile = useCallback(
    async (profile: Omit<StudentProfile, 'id' | 'email' | 'isConfigured'>) => {
      if (!uid) return;
      const userPath = `users/${uid}`;
      try {
        await updateDoc(doc(db, 'users', uid), {
          name: profile.name.trim(),
          course: profile.course,
          semester: profile.semester,
          section: profile.section,
          isConfigured: true,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }

      setStudentProfile((prev) => ({
        ...prev,
        name: profile.name.trim(),
        course: profile.course,
        semester: profile.semester,
        section: profile.section,
        isConfigured: true,
      }));
      setIsProfileModalOpen(false);
      showToast(
        `Profile saved (${profile.course} · Sem ${profile.semester} · Sec ${profile.section})`,
        'success',
      );
    },
    [uid, showToast],
  );

  const addCrAssignment = useCallback(
    async (
      assignment: Omit<CrAssignment, 'id' | 'crEmailKey' | 'assignedBy'>,
    ) => {
      if (!uid || activeRole !== 'admin') {
        showToast('Only Admins can assign Class Representatives.', 'warning');
        return;
      }
      const cleanEmail = assignment.crEmail.trim().toLowerCase();
      const crEmailKey = emailToKey(cleanEmail);
      const assignmentRef = doc(collection(db, 'crAssignments'));

      const batch = writeBatch(db);
      batch.set(assignmentRef, {
        crName: assignment.crName.trim(),
        crEmail: cleanEmail,
        crEmailKey,
        course: assignment.course,
        semester: assignment.semester,
        section: assignment.section,
        assignedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'reviewerAccess', crEmailKey), {
        assignmentId: assignmentRef.id,
        crName: assignment.crName.trim(),
        crEmail: cleanEmail,
        course: assignment.course,
        semester: assignment.semester,
        section: assignment.section,
        active: true,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        showToast(
          `Assigned ${assignment.crName.trim()} to ${assignment.course} · Sem ${assignment.semester} · Sec ${assignment.section}`,
          'success',
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'crAssignments');
      }
    },
    [uid, activeRole, showToast],
  );

  const updateCrAssignment = useCallback(
    async (
      id: string,
      patch: Partial<Omit<CrAssignment, 'id' | 'crEmailKey' | 'assignedBy'>>,
    ) => {
      if (!uid || activeRole !== 'admin') return;
      const existing = crAssignments.find((c) => c.id === id);
      if (!existing) return;

      const updatedCourse = patch.course ?? existing.course;
      const updatedSemester = patch.semester ?? existing.semester;
      const updatedSection = patch.section ?? existing.section;
      const updatedName = patch.crName?.trim() ?? existing.crName;
      const updatedEmail = patch.crEmail?.trim().toLowerCase() ?? existing.crEmail;
      const updatedEmailKey = emailToKey(updatedEmail);

      const batch = writeBatch(db);
      batch.update(doc(db, 'crAssignments', id), {
        crName: updatedName,
        crEmail: updatedEmail,
        crEmailKey: updatedEmailKey,
        course: updatedCourse,
        semester: updatedSemester,
        section: updatedSection,
        updatedAt: serverTimestamp(),
      });
      if (existing.crEmailKey && existing.crEmailKey !== updatedEmailKey) {
        batch.delete(doc(db, 'reviewerAccess', existing.crEmailKey));
      }
      batch.set(doc(db, 'reviewerAccess', updatedEmailKey), {
        assignmentId: id,
        crName: updatedName,
        crEmail: updatedEmail,
        course: updatedCourse,
        semester: updatedSemester,
        section: updatedSection,
        active: true,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        showToast('Updated CR section assignment', 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `crAssignments/${id}`);
      }
    },
    [uid, activeRole, crAssignments, showToast],
  );

  const removeCrAssignment = useCallback(
    async (id: string) => {
      if (!uid || activeRole !== 'admin') return;
      const target = crAssignments.find((c) => c.id === id);
      if (!target) return;

      const batch = writeBatch(db);
      batch.delete(doc(db, 'crAssignments', id));
      if (target.crEmailKey) {
        batch.delete(doc(db, 'reviewerAccess', target.crEmailKey));
      }
      try {
        await batch.commit();
        showToast('Removed CR authorization', 'info');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `crAssignments/${id}`);
      }
    },
    [uid, activeRole, crAssignments, showToast],
  );

  const uploadNote = useCallback(
    async (input: UploadNoteInput): Promise<AcademicNote> => {
      if (!uid) {
        throw new Error('You must sign in before uploading notes.');
      }

      const noteRef = doc(collection(db, 'notes'));
      const noteId = noteRef.id;
      const cleanFileName = sanitizePdfFileName(input.file.name);
      const sizeKb = Math.max(1, Math.round(input.file.size / 1024));
      const estimatedPages = Math.max(1, Math.min(80, Math.round(sizeKb / 85)));
      const authorCourse = `${input.course} · Sem ${input.semester} · Sec ${input.section}`;

      // Try Firebase Storage first if bucket is initialized; otherwise use Firestore chunks
      let storageMode: 'storage' | 'firestore' = 'firestore';
      let storagePath: string | undefined;
      let fileUrl: string | undefined;

      if (storageBucketAvailable !== false) {
        try {
          const candidatePath = `notes/${uid}/${noteId}/${cleanFileName}`;
          const storageRef = ref(storage, candidatePath);
          await uploadBytes(storageRef, input.file, {
            contentType: 'application/pdf',
          });
          fileUrl = await getDownloadURL(storageRef);
          storagePath = candidatePath;
          storageMode = 'storage';
          storageBucketAvailable = true;
        } catch {
          storageBucketAvailable = false;
        }
      }

      const notePayload: Record<string, unknown> = {
        title: input.title.trim(),
        subject: input.subject.trim(),
        subjectCode: input.subjectCode.trim().toUpperCase() || 'GLA-CORE',
        course: input.course,
        semester: input.semester,
        section: input.section,
        unit: input.unit,
        description: input.description.trim(),
        fileName: cleanFileName,
        fileSizeKb: sizeKb,
        pageCount: estimatedPages,
        storageMode,
        authorId: uid,
        authorName: studentProfile.name || 'Student Contributor',
        authorCourse,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        downloadCount: 0,
      };
      if (storagePath) notePayload.storagePath = storagePath;
      if (fileUrl) notePayload.fileUrl = fileUrl;

      try {
        await setDoc(noteRef, notePayload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `notes/${noteId}`);
      }

      if (storageMode === 'firestore') {
        try {
          const buffer = await input.file.arrayBuffer();
          const bytes = new Uint8Array(buffer);
          const totalChunks = Math.max(
            1,
            Math.ceil(bytes.byteLength / BINARY_CHUNK_BYTES),
          );

          await setDoc(doc(db, 'noteFiles', noteId), {
            noteId,
            authorId: uid,
            fileName: cleanFileName,
            fileSizeKb: sizeKb,
            chunkCount: totalChunks,
            mimeType: 'application/pdf',
            createdAt: serverTimestamp(),
          });

          const chunkBatchLimit = 10;
          for (let start = 0; start < totalChunks; start += chunkBatchLimit) {
            const batch = writeBatch(db);
            const end = Math.min(totalChunks, start + chunkBatchLimit);
            for (let idx = start; idx < end; idx++) {
              const chunkBytes = bytes.subarray(
                idx * BINARY_CHUNK_BYTES,
                (idx + 1) * BINARY_CHUNK_BYTES,
              );
              batch.set(doc(db, 'noteFiles', noteId, 'chunks', String(idx)), {
                authorId: uid,
                index: idx,
                data: uint8ArrayToBase64(chunkBytes),
              });
            }
            await batch.commit();
          }
        } catch (error) {
          // Clean up parent note if binary upload failed
          await deleteDoc(noteRef).catch(() => undefined);
          handleFirestoreError(
            error,
            OperationType.CREATE,
            `noteFiles/${noteId}`,
          );
        }
      }

      await savePdfBlob(noteId, input.file);
      showToast(
        `Submitted for Sec ${input.section} CR review (${input.course} · Sem ${input.semester})`,
        'success',
      );

      return {
        id: noteId,
        title: String(notePayload.title),
        subject: String(notePayload.subject),
        subjectCode: String(notePayload.subjectCode),
        course: input.course,
        semester: input.semester,
        section: input.section,
        unit: input.unit,
        description: String(notePayload.description),
        fileName: cleanFileName,
        fileSizeKb: sizeKb,
        pageCount: estimatedPages,
        storageMode,
        storagePath,
        fileUrl,
        authorId: uid,
        authorName: String(notePayload.authorName),
        authorCourse,
        status: 'pending',
        createdAt: new Date().toISOString().slice(0, 10),
        downloadCount: 0,
      };
    },
    [uid, studentProfile.name, showToast],
  );

  const updateMyNote = useCallback(
    async (
      noteId: string,
      patch: {
        title: string;
        subject: string;
        subjectCode: string;
        course: string;
        semester: number;
        section: string;
        unit: number;
        description: string;
      },
    ) => {
      if (!uid) return;
      const target = notes.find((n) => n.id === noteId);
      if (!target || target.authorId !== uid || target.status === 'approved') {
        showToast('Only your pending or rejected notes can be edited.', 'warning');
        return;
      }

      try {
        await updateDoc(doc(db, 'notes', noteId), {
          title: patch.title.trim(),
          subject: patch.subject.trim(),
          subjectCode: patch.subjectCode.trim().toUpperCase() || 'GLA-CORE',
          course: patch.course,
          semester: patch.semester,
          section: patch.section,
          unit: patch.unit,
          description: patch.description.trim(),
          status: 'pending',
          rejectionReason: deleteField(),
          updatedAt: serverTimestamp(),
        });
        showToast('Note updated and resubmitted for review', 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `notes/${noteId}`);
      }
    },
    [uid, notes, showToast],
  );

  const deleteMyNote = useCallback(
    async (noteId: string) => {
      if (!uid) return;
      const target = notes.find((n) => n.id === noteId);
      if (!target) return;
      if (activeRole !== 'admin' && (target.authorId !== uid || target.status === 'approved')) {
        showToast('Approved notes cannot be deleted by contributors.', 'warning');
        return;
      }

      try {
        if (target.storageMode === 'firestore') {
          const metaSnap = await getDoc(doc(db, 'noteFiles', noteId));
          if (metaSnap.exists()) {
            const chunkCount = Number(
              (metaSnap.data() as { chunkCount?: number }).chunkCount ?? 0,
            );
            const batch = writeBatch(db);
            for (let i = 0; i < chunkCount; i++) {
              batch.delete(doc(db, 'noteFiles', noteId, 'chunks', String(i)));
            }
            batch.delete(doc(db, 'noteFiles', noteId));
            await batch.commit();
          }
        }
        await deleteDoc(doc(db, 'notes', noteId));
        showToast('Note removed from your library', 'info');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `notes/${noteId}`);
      }
    },
    [uid, activeRole, notes, showToast],
  );

  const toggleBookmark = useCallback(
    async (noteId: string) => {
      if (!uid) return;
      const bookmarkRef = doc(db, 'users', uid, 'bookmarks', noteId);
      const exists = bookmarkedIds.includes(noteId);
      try {
        if (exists) {
          await deleteDoc(bookmarkRef);
          showToast('Removed note from your bookmarks', 'info');
        } else {
          await setDoc(bookmarkRef, {
            userId: uid,
            noteId,
            createdAt: serverTimestamp(),
          });
          showToast('Saved note to your private bookmarks', 'success');
        }
      } catch (error) {
        handleFirestoreError(
          error,
          exists ? OperationType.DELETE : OperationType.CREATE,
          `users/${uid}/bookmarks/${noteId}`,
        );
      }
    },
    [uid, bookmarkedIds, showToast],
  );

  const downloadNote = useCallback(
    async (noteId: string) => {
      const target = notes.find((n) => n.id === noteId);
      if (!target) return;

      try {
        const pdfBlob = await fetchPdfBlobFromCloud(target);
        triggerNoteDownload(target, pdfBlob);

        if (target.status === 'approved') {
          try {
            await updateDoc(doc(db, 'notes', noteId), {
              downloadCount: increment(1),
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Non-blocking counter failure
          }
        }
        showToast(`Downloading ${target.fileName}`, 'success');
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Unable to retrieve the stored PDF right now.',
          'warning',
        );
      }
    },
    [notes, showToast],
  );

  const submitReport = useCallback(
    async (noteId: string, reason: string, details?: string) => {
      if (!uid) return;
      const target = notes.find((n) => n.id === noteId);
      if (!target) return;

      const reportRef = doc(collection(db, 'reports'));
      const payload: Record<string, unknown> = {
        noteId,
        noteTitle: target.title,
        noteCourse: target.course,
        noteSemester: target.semester,
        noteSection: target.section,
        reportedByUid: uid,
        reportedByName: currentUserName,
        reason,
        resolved: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (details?.trim()) {
        payload.details = details.trim();
      }

      try {
        await setDoc(reportRef, payload);
        showToast('Report submitted to Class Representative queue', 'warning');
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.CREATE,
          `reports/${reportRef.id}`,
        );
      }
    },
    [uid, notes, currentUserName, showToast],
  );

  const resolveReport = useCallback(
    async (reportId: string) => {
      if (!uid || (activeRole !== 'admin' && activeRole !== 'cr')) return;
      try {
        await updateDoc(doc(db, 'reports', reportId), {
          resolved: true,
          resolvedBy: currentUserName,
          updatedAt: serverTimestamp(),
        });
        showToast('Marked flagged report as resolved', 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
      }
    },
    [uid, activeRole, currentUserName, showToast],
  );

  const approveNote = useCallback(
    async (noteId: string) => {
      if (!uid) return;
      const target = notes.find((n) => n.id === noteId);
      if (!target) return;

      if (activeRole === 'student') {
        showToast('Students cannot approve notes.', 'warning');
        return;
      }
      if (activeRole === 'cr' && !isNoteInCrScope(target, activeCr)) {
        showToast(
          'CRs can only approve notes belonging to their assigned course, semester, and section.',
          'warning',
        );
        return;
      }

      const reviewerLabel =
        activeRole === 'admin'
          ? 'Platform Admin'
          : activeCr
            ? `${activeCr.crName} (CR)`
            : 'Class Representative';
      const today = new Date().toISOString().slice(0, 10);

      try {
        await updateDoc(doc(db, 'notes', noteId), {
          status: 'approved',
          rejectionReason: deleteField(),
          reviewedBy: reviewerLabel,
          reviewedByUid: uid,
          reviewedAt: today,
          updatedAt: serverTimestamp(),
        });
        showToast('Note approved and published to Browse Notes', 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `notes/${noteId}`);
      }
    },
    [uid, notes, activeRole, activeCr, showToast],
  );

  const rejectNote = useCallback(
    async (noteId: string, reason: string) => {
      if (!uid) return;
      const target = notes.find((n) => n.id === noteId);
      if (!target) return;

      if (activeRole === 'student') {
        showToast('Students cannot reject notes.', 'warning');
        return;
      }
      if (activeRole === 'cr' && !isNoteInCrScope(target, activeCr)) {
        showToast(
          'CRs can only reject notes belonging to their assigned course, semester, and section.',
          'warning',
        );
        return;
      }

      const reviewerLabel =
        activeRole === 'admin'
          ? 'Platform Admin'
          : activeCr
            ? `${activeCr.crName} (CR)`
            : 'Class Representative';
      const today = new Date().toISOString().slice(0, 10);

      try {
        await updateDoc(doc(db, 'notes', noteId), {
          status: 'rejected',
          rejectionReason: reason.trim(),
          reviewedBy: reviewerLabel,
          reviewedByUid: uid,
          reviewedAt: today,
          updatedAt: serverTimestamp(),
        });
        showToast('Note rejected with feedback saved for contributor', 'warning');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `notes/${noteId}`);
      }
    },
    [uid, notes, activeRole, activeCr, showToast],
  );

  const generateNoteSummary = useCallback(
    async (noteId: string): Promise<NoteSummary> => {
      if (!auth.currentUser) {
        throw new Error('Please sign in to generate AI study summaries.');
      }
      const target = notes.find((n) => n.id === noteId);
      if (!target) {
        throw new Error('Note could not be found.');
      }

      const idToken = await auth.currentUser.getIdToken();
      let pdfBase64: string | undefined;
      try {
        pdfBase64 = await fetchPdfBase64ForSummary(target);
      } catch {
        pdfBase64 = undefined;
      }

      const requestSummary = async (
        inlinePdfBase64?: string,
      ): Promise<{ ok: boolean; status: number; summary?: NoteSummary; error?: string }> => {
        const res = await fetch('/api/notes/summarize', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            title: target.title,
            subject: target.subject,
            subjectCode: target.subjectCode,
            semester: target.semester,
            unit: target.unit,
            description: target.description,
            pdfBase64: inlinePdfBase64,
          }),
        });

        const rawText = await res.text();
        let parsed: { summary?: NoteSummary; error?: string } = {};
        try {
          parsed = rawText
            ? (JSON.parse(rawText) as { summary?: NoteSummary; error?: string })
            : {};
        } catch {
          parsed = {};
        }

        return {
          ok: res.ok,
          status: res.status,
          summary: parsed.summary,
          error:
            parsed.error ||
            (!res.ok ? `Summary request failed (${res.status}).` : undefined),
        };
      };

      let result = await requestSummary(pdfBase64);
      if (!result.ok && result.status === 413 && pdfBase64) {
        result = await requestSummary(undefined);
      }

      if (!result.ok || !result.summary) {
        throw new Error(
          result.error || 'Failed to generate AI summary for this note.',
        );
      }

      const summary = result.summary;
      try {
        await updateDoc(doc(db, 'notes', noteId), {
          aiSummary: summary,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `notes/${noteId}`);
      }

      showToast('AI study summary generated and saved online', 'success');
      return summary;
    },
    [notes, showToast],
  );

  const value = useMemo<NotesContextValue>(
    () => ({
      authReady,
      firebaseUser,
      needsEmailVerification,
      authPortalMode,
      authError,
      authNotice,
      isSigningIn,
      activeRole,
      studentProfile,
      crAssignments,
      activeCr,
      notes,
      bookmarkedIds,
      reports,
      isProfileModalOpen,
      currentUserName,
      currentUserId: uid ?? '',
      toast,
      dismissToast,
      showToast,
      setAuthPortalMode,
      clearAuthError,
      clearAuthNotice,
      signInWithGoogle,
      signInContributorEmail,
      signUpContributorEmail,
      signInReviewerEmail,
      resendVerificationEmail,
      refreshVerificationStatus,
      logout,
      openProfileModal,
      closeProfileModal,
      updateStudentProfile,
      addCrAssignment,
      updateCrAssignment,
      removeCrAssignment,
      uploadNote,
      updateMyNote,
      deleteMyNote,
      toggleBookmark,
      downloadNote,
      submitReport,
      resolveReport,
      approveNote,
      rejectNote,
      generateNoteSummary,
    }),
    [
      authReady,
      firebaseUser,
      needsEmailVerification,
      authPortalMode,
      authError,
      authNotice,
      isSigningIn,
      activeRole,
      studentProfile,
      crAssignments,
      activeCr,
      notes,
      bookmarkedIds,
      reports,
      isProfileModalOpen,
      currentUserName,
      uid,
      toast,
      dismissToast,
      showToast,
      setAuthPortalMode,
      clearAuthError,
      clearAuthNotice,
      signInWithGoogle,
      signInContributorEmail,
      signUpContributorEmail,
      signInReviewerEmail,
      resendVerificationEmail,
      refreshVerificationStatus,
      logout,
      openProfileModal,
      closeProfileModal,
      updateStudentProfile,
      addCrAssignment,
      updateCrAssignment,
      removeCrAssignment,
      uploadNote,
      updateMyNote,
      deleteMyNote,
      toggleBookmark,
      downloadNote,
      submitReport,
      resolveReport,
      approveNote,
      rejectNote,
      generateNoteSummary,
    ],
  );

  return (
    <NotesContext.Provider value={value}>{children}</NotesContext.Provider>
  );
}

export function useNotes(): NotesContextValue {
  const ctx = useContext(NotesContext);
  if (!ctx) {
    throw new Error('useNotes must be used within NotesProvider');
  }
  return ctx;
}

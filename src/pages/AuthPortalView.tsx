import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Eye,
  EyeOff,
  FolderCheck,
  GraduationCap,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  User,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useRef, useState, type FormEvent } from 'react';
import { useNotes } from '../context/NotesContext';
import { COURSES, SECTIONS, SEMESTERS } from '../data/sampleNotes';

type ContributorTab = 'signin' | 'signup';
type SignInMethod = 'email' | 'phone';

const COUNTRY_CODES = [
  { code: '+91', label: 'IN +91' },
  { code: '+1', label: 'US +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+971', label: 'AE +971' },
  { code: '+65', label: 'SG +65' },
  { code: '+61', label: 'AU +61' },
];

function GoogleMark() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.09A11.99 11.99 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28V6.63H1.27A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.27 5.37l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0 7.31 0 3.25 2.69 1.27 6.63l4 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </svg>
  );
}

const INPUT_BASE =
  'h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-navy-950 placeholder:text-slate-400 transition-all duration-150 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-600/10';

const SELECT_BASE =
  'mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-navy-950 transition-all duration-150 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-600/10';

export function AuthPortalView() {
  const {
    authPortalMode,
    needsEmailVerification,
    firebaseUser,
    authError,
    authNotice,
    isSigningIn,
    phoneOtpSent,
    pendingPhoneNumber,
    setAuthPortalMode,
    clearAuthError,
    clearAuthNotice,
    signInWithGoogle,
    signInContributorEmail,
    signUpContributorEmail,
    signInReviewerEmail,
    sendPhoneOtp,
    verifyPhoneOtp,
    resetPhoneAuth,
    resendVerificationEmail,
    refreshVerificationStatus,
    logout,
  } = useNotes();

  const [contributorTab, setContributorTab] = useState<ContributorTab>('signin');
  const [signInMethod, setSignInMethod] = useState<SignInMethod>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [course, setCourse] = useState<string>(COURSES[0]);
  const [semester, setSemester] = useState<number>(4);
  const [section, setSection] = useState<string>('A');
  const [countryCode, setCountryCode] = useState<string>('+91');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);

  const displayError = localError ?? authError;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const resolveE164Phone = (): string | null => {
    const cleaned = phoneInput.replace(/[\s()-]/g, '').trim();
    if (!cleaned) return null;
    if (cleaned.startsWith('+')) {
      return /^\+[1-9]\d{6,14}$/.test(cleaned) ? cleaned : null;
    }
    const digits = cleaned.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) {
      return null;
    }
    const combined = `${countryCode}${digits}`;
    return /^\+[1-9]\d{6,14}$/.test(combined) ? combined : null;
  };

  const handleContributorSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();
    clearAuthNotice();

    if (!emailRegex.test(email.trim())) {
      setLocalError('Please enter a valid university or personal email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }

    if (contributorTab === 'signup') {
      if (fullName.trim().length < 2) {
        setLocalError('Please enter your full name (at least 2 characters).');
        return;
      }
      await signUpContributorEmail({
        name: fullName.trim(),
        email: email.trim(),
        password,
        course,
        semester,
        section,
      });
    } else {
      await signInContributorEmail(email.trim(), password);
    }
  };

  const handleReviewerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();
    clearAuthNotice();

    if (!emailRegex.test(email.trim())) {
      setLocalError('Please enter a valid authorized reviewer email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    await signInReviewerEmail(email.trim(), password);
  };

  const handleSendPhoneOtp = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();
    clearAuthNotice();

    const formattedPhone = resolveE164Phone();
    if (!formattedPhone) {
      setLocalError(
        'Please enter a valid mobile number (7–15 digits, with or without country code).',
      );
      return;
    }
    if (!recaptchaContainerRef.current) {
      setLocalError('Verification widget is not ready yet. Please try again.');
      return;
    }
    setOtpCode('');
    await sendPhoneOtp(formattedPhone, recaptchaContainerRef.current);
  };

  const handleVerifyPhoneOtp = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();

    const digitsOnly = otpCode.replace(/\D/g, '');
    if (digitsOnly.length !== 6) {
      setLocalError('Please enter the 6-digit SMS verification code.');
      return;
    }
    await verifyPhoneOtp(digitsOnly);
  };

  const handleResendPhoneOtp = async () => {
    setLocalError(null);
    clearAuthError();
    clearAuthNotice();
    const targetPhone = pendingPhoneNumber ?? resolveE164Phone();
    if (!targetPhone || !recaptchaContainerRef.current) {
      resetPhoneAuth();
      return;
    }
    setOtpCode('');
    await sendPhoneOtp(targetPhone, recaptchaContainerRef.current);
  };

  if (needsEmailVerification && firebaseUser) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4 py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(30,66,118,0.08),_transparent_60%)]"
          />
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-8 shadow-[0_20px_50px_-15px_rgba(10,22,40,0.12)]"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-950 text-white shadow-sm">
              <MailCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-5 font-display text-xl font-bold tracking-tight text-navy-950">
              Verify Your Email Address
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              We sent a verification link to{' '}
              <strong className="font-semibold text-navy-950">
                {firebaseUser.email}
              </strong>
              . Open that link to activate your NoteNest account.
            </p>

            {displayError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{displayError}</span>
              </div>
            )}

            {authNotice && !displayError && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-medium text-blue-900"
              >
                {authNotice}
              </div>
            )}

            <div className="mt-6 space-y-3">
              <motion.button
                type="button"
                whileTap={{ scale: 0.99 }}
                disabled={isSigningIn}
                onClick={() => {
                  setLocalError(null);
                  void refreshVerificationStatus();
                }}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-navy-950 to-navy-800 px-4 text-sm font-semibold text-white shadow-sm transition-all hover:from-navy-900 hover:to-navy-700 disabled:opacity-60"
              >
                {isSigningIn && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {isSigningIn
                    ? 'Checking Verification...'
                    : 'I Have Verified — Continue'}
                </span>
              </motion.button>
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => {
                  setLocalError(null);
                  void resendVerificationEmail();
                }}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                Resend Verification Email
              </button>
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => {
                  setLocalError(null);
                  setContributorTab('signin');
                  void logout();
                }}
                className="inline-flex h-10 w-full items-center justify-center rounded-xl text-xs font-medium text-slate-500 transition-colors hover:text-navy-950 disabled:opacity-60"
              >
                Sign out and use another account
              </button>
            </div>
          </motion.div>
        </div>
      </MotionConfig>
    );
  }

  if (authPortalMode === 'reviewer') {
    return (
      <MotionConfig reducedMotion="user">
        <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-navy-950 px-4 py-7 text-white sm:px-6 lg:px-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(37,99,235,0.18),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(30,66,118,0.28),_transparent_60%)]"
          />

          <header className="relative mx-auto flex w-full max-w-5xl items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-sm ring-1 ring-white/15">
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
                NoteNest
              </span>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                setLocalError(null);
                setShowPassword(false);
                setAuthPortalMode('contributor');
              }}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-semibold text-slate-100 backdrop-blur-sm transition-colors hover:border-white/25 hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Student Contributor Login</span>
            </motion.button>
          </header>

          <motion.main
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="relative mx-auto my-8 grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-white/15 bg-white text-slate-900 shadow-[0_28px_70px_-15px_rgba(2,6,23,0.65)] lg:grid-cols-12"
          >
            <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-navy-900 via-navy-900 to-navy-800 p-8 text-white lg:col-span-5 lg:p-10">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-20 [background-image:radial-gradient(rgba(148,163,184,0.4)_1px,transparent_1px)] [background-size:20px_20px]"
              />
              <div className="relative">
                <p className="text-xs font-semibold tracking-wide text-blue-300">
                  Restricted Moderation Portal
                </p>
                <h1 className="mt-3 font-display text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl [text-wrap:balance]">
                  Class Representative &amp; Admin Sign-In
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  Sign in with an Admin-authorized Class Representative account to
                  inspect, approve, or reject PDF uploads for your assigned
                  course, semester, and section.
                </p>

                <ul className="mt-8 space-y-4">
                  <li className="flex items-start gap-3.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-blue-300 ring-1 ring-white/15">
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">
                        Role-Verified Access Control
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                        Only CRs registered by a Platform Admin can enter the
                        review queue.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-blue-300 ring-1 ring-white/15">
                      <FolderCheck className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">
                        Section-Scoped Moderation
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                        Review submissions and resolve flagged notes strictly for
                        your assigned cohort.
                      </p>
                    </div>
                  </li>
                </ul>
              </div>

              <div className="relative mt-8 border-t border-white/10 pt-5 text-xs leading-relaxed text-slate-300">
                Standard student contributor accounts are automatically denied
                access to moderation routes.
              </div>
            </div>

            <div className="p-7 sm:p-10 lg:col-span-7 lg:p-11">
              <div className="max-w-lg">
                <h2 className="font-display text-2xl font-bold tracking-tight text-navy-950">
                  Reviewer Authentication
                </h2>
                <p className="mt-1.5 text-sm text-slate-500">
                  Use your authorized GLA University email assigned in the Admin
                  CR registry.
                </p>

                <AnimatePresence mode="wait">
                  {displayError && (
                    <motion.div
                      key={displayError}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                      role="alert"
                      className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
                    >
                      <ShieldAlert
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{displayError}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.99 }}
                  disabled={isSigningIn}
                  onClick={() => {
                    setLocalError(null);
                    void signInWithGoogle('reviewer');
                  }}
                  className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-navy-950 shadow-xs transition-all hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
                >
                  {isSigningIn ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <GoogleMark />
                  )}
                  <span>Sign In with Authorized Google Account</span>
                </motion.button>

                <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
                  <div className="h-px flex-1 bg-slate-200" />
                  <span>or use Reviewer Email &amp; Password</span>
                  <div className="h-px flex-1 bg-slate-200" />
                </div>

                <form
                  noValidate
                  onSubmit={(e) => {
                    void handleReviewerSubmit(e);
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label
                      htmlFor="reviewer-email"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Authorized Reviewer Email
                    </label>
                    <div className="relative mt-1.5">
                      <Mail
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="reviewer-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="cr.name@gla.ac.in"
                        className={`${INPUT_BASE} pr-4 pl-10`}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reviewer-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Password
                    </label>
                    <div className="relative mt-1.5">
                      <Lock
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="reviewer-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className={`${INPUT_BASE} pr-11 pl-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? 'Hide password' : 'Show password'
                        }
                        className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-navy-950"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.99 }}
                    disabled={isSigningIn}
                    className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-navy-950 to-navy-800 px-4 text-sm font-semibold text-white shadow-sm transition-all hover:from-navy-900 hover:to-navy-700 disabled:opacity-60"
                  >
                    {isSigningIn ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Verifying Reviewer Access...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                        <span>Verify &amp; Open Review Dashboard</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </motion.button>
                </form>
              </div>
            </div>
          </motion.main>

          <footer className="relative text-center text-xs text-slate-400">
            NoteNest · GLA University Digital Notes Sharing Platform
          </footer>
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-slate-50 px-4 py-7 sm:px-6 lg:px-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(30,66,118,0.08),_transparent_58%),radial-gradient(ellipse_at_bottom_right,_rgba(37,99,235,0.05),_transparent_50%)]"
        />

        <header className="relative mx-auto flex w-full max-w-5xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-navy-950 to-navy-800 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-navy-950 whitespace-nowrap shrink-0">
              NoteNest
            </span>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              setLocalError(null);
              clearAuthError();
              clearAuthNotice();
              resetPhoneAuth();
              setOtpCode('');
              setShowPassword(false);
              setAuthPortalMode('reviewer');
            }}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-navy-900 shadow-xs transition-all hover:border-navy-700/30 hover:bg-navy-950 hover:text-white whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Reviewer / CR Sign-In</span>
          </motion.button>
        </header>

        <motion.main
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="relative mx-auto my-8 grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_20px_50px_-15px_rgba(10,22,40,0.12)] lg:grid-cols-12"
        >
          <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-8 text-white lg:col-span-5 lg:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20 [background-image:radial-gradient(rgba(148,163,184,0.4)_1px,transparent_1px)] [background-size:20px_20px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-blue-500/15 blur-3xl"
            />

            <div className="relative">
              <p className="text-xs font-semibold tracking-wide text-blue-300">
                GLA University Academic Repository
              </p>
              <h1 className="mt-3 font-display text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl [text-wrap:balance]">
                Share and discover verified lecture notes
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Create your student profile with your course, semester, and
                section. Upload unit-wise PDFs for Class Representative approval
                and organize your study materials cleanly.
              </p>

              <ul className="mt-8 space-y-5">
                <li className="flex items-start gap-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-blue-300 ring-1 ring-white/15">
                    <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      CR-Verified Academic Library
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                      Browse peer-contributed PDF notes organized by semester,
                      section, and syllabus unit.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-blue-300 ring-1 ring-white/15">
                    <FolderCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Private Library &amp; Bookmarks
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                      Track your own upload review statuses, revision feedback,
                      and saved exam bookmarks privately.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-blue-300 ring-1 ring-white/15">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Cross-Device Cloud Persistence
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                      Every approved PDF and bookmark stays securely synced
                      across sessions and devices.
                    </p>
                  </div>
                </li>
              </ul>
            </div>

            <div className="relative mt-8 border-t border-white/10 pt-5 text-xs text-slate-300">
              Built for GLA University students and academic cohorts.
            </div>
          </div>

          <div className="p-7 sm:p-10 lg:col-span-7 lg:p-11">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-navy-950">
                  {contributorTab === 'signin'
                    ? 'Student Sign In'
                    : 'Create Contributor Account'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {contributorTab === 'signin'
                    ? 'Access verified lecture notes and manage your uploads.'
                    : 'Set up your student profile to upload and bookmark notes.'}
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Contributor auth mode"
                className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={contributorTab === 'signin'}
                  onClick={() => {
                    setContributorTab('signin');
                    setLocalError(null);
                    clearAuthError();
                    clearAuthNotice();
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    contributorTab === 'signin'
                      ? 'bg-white text-navy-950 shadow-xs'
                      : 'text-slate-600 hover:text-navy-950'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={contributorTab === 'signup'}
                  onClick={() => {
                    setContributorTab('signup');
                    setSignInMethod('email');
                    setLocalError(null);
                    clearAuthError();
                    clearAuthNotice();
                    resetPhoneAuth();
                    setOtpCode('');
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    contributorTab === 'signup'
                      ? 'bg-white text-navy-950 shadow-xs'
                      : 'text-slate-600 hover:text-navy-950'
                  }`}
                >
                  Create Account
                </button>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {displayError && (
                <motion.div
                  key={displayError}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
                >
                  <ShieldAlert
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{displayError}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {authNotice && !displayError && (
              <div
                role="status"
                className="mt-5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-medium text-blue-900"
              >
                {authNotice}
              </div>
            )}

            <motion.button
              type="button"
              whileTap={{ scale: 0.99 }}
              disabled={isSigningIn}
              onClick={() => {
                setLocalError(null);
                clearAuthError();
                clearAuthNotice();
                void signInWithGoogle('contributor');
              }}
              className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-navy-950 shadow-xs transition-all hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
            >
              {isSigningIn ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <GoogleMark />
              )}
              <span>Continue with Google</span>
            </motion.button>

            <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
              <div className="h-px flex-1 bg-slate-200" />
              <span>
                {contributorTab === 'signin'
                  ? 'or sign in with'
                  : 'or create account with Email'}
              </span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            {contributorTab === 'signin' && (
              <div
                role="tablist"
                aria-label="Sign-in method"
                className="mb-5 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={signInMethod === 'email'}
                  onClick={() => {
                    setSignInMethod('email');
                    setLocalError(null);
                    clearAuthError();
                    clearAuthNotice();
                    resetPhoneAuth();
                    setOtpCode('');
                  }}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    signInMethod === 'email'
                      ? 'bg-white text-navy-950 shadow-xs'
                      : 'text-slate-600 hover:text-navy-950'
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Email &amp; Password</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={signInMethod === 'phone'}
                  onClick={() => {
                    setSignInMethod('phone');
                    setLocalError(null);
                    clearAuthError();
                    clearAuthNotice();
                  }}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    signInMethod === 'phone'
                      ? 'bg-white text-navy-950 shadow-xs'
                      : 'text-slate-600 hover:text-navy-950'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Phone Number</span>
                </button>
              </div>
            )}

            {contributorTab === 'signin' && signInMethod === 'phone' ? (
              <div className="space-y-4">
                {!phoneOtpSent ? (
                  <form
                    noValidate
                    onSubmit={(e) => {
                      void handleSendPhoneOtp(e);
                    }}
                    className="space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="contrib-phone"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Mobile Number
                      </label>
                      <div className="mt-1.5 flex gap-2.5">
                        <select
                          aria-label="Country calling code"
                          value={countryCode}
                          onChange={(e) => setCountryCode(e.target.value)}
                          className="h-11 w-28 shrink-0 rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-semibold text-navy-950 transition-all duration-150 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-600/10"
                        >
                          {COUNTRY_CODES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.label}
                            </option>
                          ))}
                        </select>

                        <div className="relative flex-1">
                          <Phone
                            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                            aria-hidden="true"
                          />
                          <input
                            id="contrib-phone"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel-national"
                            required
                            value={phoneInput}
                            onChange={(e) => setPhoneInput(e.target.value)}
                            placeholder="98765 43210"
                            className={`${INPUT_BASE} pr-4 pl-10`}
                          />
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-slate-500">
                        We will send a 6-digit SMS code to verify your number.
                        New accounts can set up their course and section right
                        after sign-in.
                      </p>
                    </div>

                    <div
                      ref={recaptchaContainerRef}
                      className="flex justify-center"
                    />

                    <motion.button
                      type="submit"
                      whileTap={{ scale: 0.99 }}
                      disabled={isSigningIn}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-navy-950 to-navy-800 px-4 text-sm font-semibold text-white shadow-sm transition-all hover:from-navy-900 hover:to-navy-700 disabled:opacity-60"
                    >
                      {isSigningIn ? (
                        <>
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                          <span>Sending Verification Code...</span>
                        </>
                      ) : (
                        <>
                          <Smartphone className="h-4 w-4" aria-hidden="true" />
                          <span>Send Verification Code</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </>
                      )}
                    </motion.button>
                  </form>
                ) : (
                  <form
                    noValidate
                    onSubmit={(e) => {
                      void handleVerifyPhoneOtp(e);
                    }}
                    className="space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                      <span className="text-slate-600">
                        Code sent to{' '}
                        <strong className="font-semibold text-navy-950">
                          {pendingPhoneNumber}
                        </strong>
                      </span>
                      <button
                        type="button"
                        disabled={isSigningIn}
                        onClick={() => {
                          setLocalError(null);
                          clearAuthError();
                          clearAuthNotice();
                          resetPhoneAuth();
                          setOtpCode('');
                        }}
                        className="font-semibold text-blue-700 hover:text-navy-950 disabled:opacity-60 whitespace-nowrap shrink-0"
                      >
                        Change number
                      </button>
                    </div>

                    <div>
                      <label
                        htmlFor="contrib-otp"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        6-Digit Verification Code
                      </label>
                      <input
                        id="contrib-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) =>
                          setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="000000"
                        className={`${INPUT_BASE} mt-1.5 px-4 text-center font-mono text-base font-semibold tracking-[0.35em]`}
                      />
                    </div>

                    <div
                      ref={recaptchaContainerRef}
                      className="flex justify-center"
                    />

                    <div className="space-y-2.5">
                      <motion.button
                        type="submit"
                        whileTap={{ scale: 0.99 }}
                        disabled={isSigningIn}
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-navy-950 to-navy-800 px-4 text-sm font-semibold text-white shadow-sm transition-all hover:from-navy-900 hover:to-navy-700 disabled:opacity-60"
                      >
                        {isSigningIn ? (
                          <>
                            <Loader2
                              className="h-4 w-4 animate-spin"
                              aria-hidden="true"
                            />
                            <span>Verifying Code...</span>
                          </>
                        ) : (
                          <>
                            <span>Verify Code &amp; Sign In</span>
                            <ArrowRight
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          </>
                        )}
                      </motion.button>

                      <button
                        type="button"
                        disabled={isSigningIn}
                        onClick={() => {
                          void handleResendPhoneOtp();
                        }}
                        className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
                      >
                        Resend SMS Code
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <form
                noValidate
                onSubmit={(e) => {
                  void handleContributorSubmit(e);
                }}
                className="space-y-4"
              >
              <AnimatePresence initial={false}>
                {contributorTab === 'signup' && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="contrib-name"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Full Name
                      </label>
                      <div className="relative mt-1.5">
                        <User
                          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          id="contrib-name"
                          type="text"
                          required
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g., Ananya Sharma"
                          className={`${INPUT_BASE} pr-4 pl-10`}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor="contrib-course"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Course
                        </label>
                        <select
                          id="contrib-course"
                          value={course}
                          onChange={(e) => setCourse(e.target.value)}
                          className={SELECT_BASE}
                        >
                          {COURSES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="contrib-sem"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Semester
                        </label>
                        <select
                          id="contrib-sem"
                          value={semester}
                          onChange={(e) => setSemester(Number(e.target.value))}
                          className={SELECT_BASE}
                        >
                          {SEMESTERS.map((sem) => (
                            <option key={sem} value={sem}>
                              Semester {sem}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="contrib-sec"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Section
                        </label>
                        <select
                          id="contrib-sec"
                          value={section}
                          onChange={(e) => setSection(e.target.value)}
                          className={SELECT_BASE}
                        >
                          {SECTIONS.map((sec) => (
                            <option key={sec} value={sec}>
                              Section {sec}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contrib-email"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Email Address
                  </label>
                  <div className="relative mt-1.5">
                    <Mail
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="contrib-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@gla.ac.in"
                      className={`${INPUT_BASE} pr-4 pl-10`}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contrib-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <Lock
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="contrib-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={
                        contributorTab === 'signin'
                          ? 'current-password'
                          : 'new-password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 6 characters"
                      className={`${INPUT_BASE} pr-11 pl-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                      className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-navy-950"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <motion.button
                type="submit"
                whileTap={{ scale: 0.99 }}
                disabled={isSigningIn}
                className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-navy-950 to-navy-800 px-4 text-sm font-semibold text-white shadow-sm transition-all hover:from-navy-900 hover:to-navy-700 disabled:opacity-60"
              >
                {isSigningIn && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {isSigningIn
                    ? contributorTab === 'signin'
                      ? 'Signing In...'
                      : 'Creating Account...'
                    : contributorTab === 'signin'
                      ? 'Sign In as Student Contributor'
                      : 'Create Student Account'}
                </span>
                {!isSigningIn && (
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                )}
              </motion.button>
            </form>
            )}
          </div>
        </motion.main>

        <footer className="relative text-center text-xs text-slate-500">
          NoteNest · GLA University Digital Notes Sharing Platform
        </footer>
      </div>
    </MotionConfig>
  );
}

import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  GraduationCap,
  KeyRound,
  Loader2,
  MailCheck,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { useNotes } from '../context/NotesContext';
import { COURSES, SECTIONS, SEMESTERS } from '../data/sampleNotes';

type ContributorTab = 'signin' | 'signup';

export function AuthPortalView() {
  const {
    authPortalMode,
    needsEmailVerification,
    firebaseUser,
    authError,
    authNotice,
    isSigningIn,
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
  } = useNotes();

  const [contributorTab, setContributorTab] = useState<ContributorTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [course, setCourse] = useState<string>(COURSES[0]);
  const [semester, setSemester] = useState<number>(4);
  const [section, setSection] = useState<string>('A');
  const [localError, setLocalError] = useState<string | null>(null);

  const displayError = localError ?? authError;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

  if (needsEmailVerification && firebaseUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-5 font-display text-xl font-bold text-navy-950">
            Verify Your Email Address
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            We sent a verification link to{' '}
            <strong className="text-navy-950">{firebaseUser.email}</strong>.
            Please open that link to activate your NoteNest account and protect
            platform security.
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
            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => {
                setLocalError(null);
                void refreshVerificationStatus();
              }}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-medium text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
            >
              {isSigningIn && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {isSigningIn
                  ? 'Checking Verification...'
                  : 'I Have Verified — Continue'}
              </span>
            </button>
            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => {
                setLocalError(null);
                void resendVerificationEmail();
              }}
              className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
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
              className="inline-flex h-10 w-full items-center justify-center rounded-lg text-xs font-medium text-slate-500 hover:text-navy-950 disabled:opacity-60"
            >
              Sign out and use another account
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  if (authPortalMode === 'reviewer') {
    return (
      <div className="flex min-h-screen flex-col justify-between bg-navy-950 px-4 py-8 text-white sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-base font-bold text-white">
                NoteNest
              </p>
              <p className="text-xs text-slate-300">
                GLA University Reviewer Portal
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setLocalError(null);
              setAuthPortalMode('contributor');
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Student Contributor Login</span>
          </button>
        </div>

        <div className="mx-auto my-8 grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl border border-white/10 bg-white text-slate-900 shadow-2xl lg:grid-cols-12">
          <div className="flex flex-col justify-between bg-navy-900 p-8 text-white lg:col-span-5">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-300">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Restricted Moderation Portal</span>
              </div>
              <h1 className="mt-4 font-display text-2xl font-bold leading-snug text-white">
                Class Representative &amp; Admin Sign-In
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Sign in with an Admin-authorized Class Representative account to
                review, approve, or reject PDF uploads within your assigned
                course, semester, and section.
              </p>
            </div>

            <div className="mt-8 space-y-3 border-t border-white/10 pt-5 text-xs text-slate-300">
              <p>
                Normal student contributor accounts are blocked from this portal
                and cannot access moderation endpoints.
              </p>
            </div>
          </div>

          <div className="p-8 lg:col-span-7">
            <h2 className="font-display text-xl font-bold text-navy-950">
              Reviewer Authentication
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Use your authorized GLA University email assigned in the Admin CR
              registry.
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

            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => {
                setLocalError(null);
                void signInWithGoogle('reviewer');
              }}
              className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-lg bg-navy-900 px-4 text-sm font-medium text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
            >
              {isSigningIn ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Sign In with Authorized Google Account</span>
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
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
                  className="block text-xs font-medium text-slate-700"
                >
                  Authorized Reviewer Email
                </label>
                <input
                  id="reviewer-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="cr.name@gla.ac.in"
                  className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="reviewer-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Password
                </label>
                <input
                  id="reviewer-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSigningIn}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-navy-950 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                {isSigningIn ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Verifying Reviewer Access...</span>
                  </>
                ) : (
                  <>
                    <span>Verify &amp; Open Review Dashboard</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400">
          NoteNest · GLA University Digital Notes Sharing Platform
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-950 text-white">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-base font-bold text-navy-950">
              NoteNest
            </p>
            <p className="text-xs text-slate-500">
              GLA University Academic Repository
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setLocalError(null);
            setAuthPortalMode('reviewer');
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-navy-900 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap shrink-0"
        >
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reviewer / CR Sign-In</span>
        </button>
      </div>

      <div className="mx-auto my-8 grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-12">
        <div className="flex flex-col justify-between bg-navy-950 p-8 text-white lg:col-span-5 lg:p-10">
          <div>
            <p className="text-xs font-medium tracking-wide text-blue-300">
              Student Contributor Portal
            </p>
            <h1 className="mt-3 font-display text-2xl font-bold leading-tight text-white sm:text-3xl [text-wrap:balance]">
              Share, discover, and summarize verified lecture notes
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Create your student profile with your course, semester, and
              section. Upload unit-wise PDFs for Class Representative approval,
              save private bookmarks, and generate AI exam revision guides.
            </p>

            <ul className="mt-7 space-y-3 text-xs text-slate-200">
              <li className="flex items-center gap-2.5">
                <BookOpenCheck
                  className="h-4 w-4 shrink-0 text-blue-300"
                  aria-hidden="true"
                />
                <span>Browse CR-approved PDF notes across all semesters</span>
              </li>
              <li className="flex items-center gap-2.5">
                <UserPlus
                  className="h-4 w-4 shrink-0 text-blue-300"
                  aria-hidden="true"
                />
                <span>
                  Track your own uploads, review status, and private bookmarks
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-blue-300"
                  aria-hidden="true"
                />
                <span>
                  Online cloud persistence across devices and sessions
                </span>
              </li>
            </ul>
          </div>

          <div className="mt-8 border-t border-white/10 pt-5">
            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                setAuthPortalMode('reviewer');
              }}
              className="inline-flex items-center gap-2 text-xs font-medium text-blue-300 transition-colors hover:text-white"
            >
              <span>Class Representative or Admin? Open Reviewer Sign-In</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-8 lg:col-span-7 lg:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-navy-950">
                {contributorTab === 'signin'
                  ? 'Student Sign In'
                  : 'Create Contributor Account'}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Sign in with Google or create an email/password student account.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Contributor auth mode"
              className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={contributorTab === 'signin'}
                onClick={() => {
                  setContributorTab('signin');
                  setLocalError(null);
                  clearAuthError();
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  contributorTab === 'signin'
                    ? 'bg-navy-900 text-white'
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
                  setLocalError(null);
                  clearAuthError();
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  contributorTab === 'signup'
                    ? 'bg-navy-900 text-white'
                    : 'text-slate-600 hover:text-navy-950'
                }`}
              >
                Create Account
              </button>
            </div>
          </div>

          {displayError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
            >
              {displayError}
            </div>
          )}

          <button
            type="button"
            disabled={isSigningIn}
            onClick={() => {
              setLocalError(null);
              void signInWithGoogle('contributor');
            }}
            className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-lg bg-navy-900 px-4 text-sm font-medium text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
          >
            {isSigningIn ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Continue with Google</span>
          </button>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200" />
            <span>or use Email &amp; Password</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form
            noValidate
            onSubmit={(e) => {
              void handleContributorSubmit(e);
            }}
            className="space-y-4"
          >
            {contributorTab === 'signup' && (
              <>
                <div>
                  <label
                    htmlFor="contrib-name"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Full Name
                  </label>
                  <input
                    id="contrib-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Ananya Sharma"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="contrib-course"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Course
                    </label>
                    <select
                      id="contrib-course"
                      value={course}
                      onChange={(e) => setCourse(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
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
                      className="block text-xs font-medium text-slate-700"
                    >
                      Semester
                    </label>
                    <select
                      id="contrib-sem"
                      value={semester}
                      onChange={(e) => setSemester(Number(e.target.value))}
                      className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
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
                      className="block text-xs font-medium text-slate-700"
                    >
                      Section
                    </label>
                    <select
                      id="contrib-sec"
                      value={section}
                      onChange={(e) => setSection(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
                    >
                      {SECTIONS.map((sec) => (
                        <option key={sec} value={sec}>
                          Section {sec}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contrib-email"
                  className="block text-xs font-medium text-slate-700"
                >
                  Email Address
                </label>
                <input
                  id="contrib-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@gla.ac.in"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="contrib-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Password
                </label>
                <input
                  id="contrib-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 6 characters"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSigningIn}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-navy-950 transition-colors hover:bg-slate-50 disabled:opacity-60"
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
            </button>
          </form>
        </div>
      </div>

      <p className="text-center text-xs text-slate-500">
        NoteNest · GLA University Digital Notes Sharing Platform
      </p>
    </div>
  );
}

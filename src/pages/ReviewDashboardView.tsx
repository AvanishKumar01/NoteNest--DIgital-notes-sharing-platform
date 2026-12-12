import {
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Flag,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { StatusIndicator } from '../components/common/StatusIndicator';
import { isNoteInCrScope, useNotes } from '../context/NotesContext';
import { COURSES, SECTIONS, SEMESTERS } from '../data/sampleNotes';
import type { AcademicNote } from '../types/note';
import { formatFileSize } from '../utils/pdfHelper';

interface ReviewDashboardViewProps {
  onNavigateBrowse: () => void;
  onSelectNote: (noteId: string) => void;
}

type ReviewTab = 'pending' | 'history' | 'reports' | 'assignments';

export function ReviewDashboardView({
  onNavigateBrowse,
  onSelectNote,
}: ReviewDashboardViewProps) {
  const {
    notes,
    reports,
    activeRole,
    activeCr,
    crAssignments,
    addCrAssignment,
    updateCrAssignment,
    removeCrAssignment,
    approveNote,
    rejectNote,
    resolveReport,
    downloadNote,
  } = useNotes();

  const [activeTab, setActiveTab] = useState<ReviewTab>('pending');
  const [rejectTarget, setRejectTarget] = useState<AcademicNote | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);

  const [newCrName, setNewCrName] = useState('');
  const [newCrEmail, setNewCrEmail] = useState('');
  const [newCrCourse, setNewCrCourse] = useState<string>(COURSES[0]);
  const [newCrSemester, setNewCrSemester] = useState<number>(4);
  const [newCrSection, setNewCrSection] = useState<string>('A');
  const [crFormError, setCrFormError] = useState<string | null>(null);
  const [isAddingCr, setIsAddingCr] = useState(false);

  useEffect(() => {
    if (activeRole !== 'admin' && activeTab === 'assignments') {
      setActiveTab('pending');
    }
  }, [activeRole, activeTab]);

  useEffect(() => {
    if (!rejectTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRejectTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rejectTarget]);

  const scopedNotes = useMemo(() => {
    if (activeRole === 'cr') {
      return notes.filter((n) => isNoteInCrScope(n, activeCr));
    }
    if (activeRole === 'admin') {
      return notes;
    }
    return [];
  }, [notes, activeRole, activeCr]);

  const scopedReports = useMemo(() => {
    if (activeRole === 'admin') return reports;
    if (activeRole !== 'cr' || !activeCr) return [];
    return reports.filter(
      (r) =>
        r.noteCourse === activeCr.course &&
        r.noteSemester === activeCr.semester &&
        r.noteSection === activeCr.section,
    );
  }, [reports, activeRole, activeCr]);

  const pendingNotes = useMemo(
    () => scopedNotes.filter((n) => n.status === 'pending'),
    [scopedNotes],
  );
  const approvedCount = useMemo(
    () => scopedNotes.filter((n) => n.status === 'approved').length,
    [scopedNotes],
  );
  const moderatedNotes = useMemo(
    () =>
      scopedNotes.filter(
        (n) => n.status === 'approved' || n.status === 'rejected',
      ),
    [scopedNotes],
  );
  const openReportsCount = useMemo(
    () => scopedReports.filter((r) => !r.resolved).length,
    [scopedReports],
  );

  if (activeRole === 'student') {
    return (
      <section className="rounded-xl border border-red-200 bg-white p-10 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-700">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-display text-lg font-bold text-navy-950">
          Access Denied
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
          Only authorized Class Representatives and Admins can open the review
          dashboard or approve and reject notes.
        </p>
        <button
          type="button"
          onClick={onNavigateBrowse}
          className="mt-5 inline-flex h-10 items-center rounded-lg bg-navy-900 px-4 text-sm font-medium text-white hover:bg-navy-800"
        >
          Return to Browse Notes
        </button>
      </section>
    );
  }

  const openRejectModal = (note: AcademicNote) => {
    setRejectTarget(note);
    setRejectionReason('');
    setRejectError(null);
  };

  const handleRejectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (rejectionReason.trim().length < 10) {
      setRejectError(
        'Please provide a clear rejection reason (at least 10 characters) for the contributor.',
      );
      return;
    }
    await rejectNote(rejectTarget.id, rejectionReason);
    setRejectTarget(null);
    setRejectionReason('');
    setRejectError(null);
  };

  const handleAddCr = async (e: FormEvent) => {
    e.preventDefault();
    if (newCrName.trim().length < 2) {
      setCrFormError('Please enter the Class Representative full name.');
      return;
    }
    if (!newCrEmail.trim().includes('@')) {
      setCrFormError('Please enter a valid university email address.');
      return;
    }
    setCrFormError(null);
    setIsAddingCr(true);
    try {
      await addCrAssignment({
        crName: newCrName.trim(),
        crEmail: newCrEmail.trim(),
        course: newCrCourse,
        semester: newCrSemester,
        section: newCrSection,
      });
      setNewCrName('');
      setNewCrEmail('');
    } finally {
      setIsAddingCr(false);
    }
  };

  const tabs = [
    { id: 'pending' as const, label: `Pending (${pendingNotes.length})` },
    { id: 'history' as const, label: `Decisions (${moderatedNotes.length})` },
    { id: 'reports' as const, label: `Reports (${openReportsCount})` },
    ...(activeRole === 'admin'
      ? [
          {
            id: 'assignments' as const,
            label: `CR Assignments (${crAssignments.length})`,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-950">
            {activeRole === 'admin'
              ? 'Admin Moderation & CR Section Control'
              : 'Class Representative Review Queue'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {activeRole === 'admin'
              ? 'Oversee all sections across GLA University, resolve reports, and authorize CR accounts per course, semester, and section.'
              : 'Verify syllabus accuracy, approve quality notes, and resolve reports strictly within your assigned section.'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Review queue sections"
          className="inline-flex flex-wrap self-start rounded-lg border border-slate-200 bg-white p-1"
        >
          {tabs.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tab.id)}
                className="relative rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums"
              >
                {isSelected && (
                  <motion.span
                    layoutId="review-tab-active"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-md bg-navy-900"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`relative z-10 ${
                    isSelected
                      ? 'text-white'
                      : 'text-slate-600 hover:text-navy-950'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {activeRole === 'cr' && activeCr && (
        <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/60 p-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-navy-950">
              Authorized Reviewer: {activeCr.crName} ({activeCr.crEmail})
            </p>
            <p className="mt-0.5 text-xs text-slate-700 tabular-nums">
              Assigned Scope: {activeCr.course} · Semester {activeCr.semester} ·
              Section {activeCr.section} — Server security rules restrict your
              queue exclusively to this section.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            {activeRole === 'cr' ? 'Section Pending Review' : 'Pending Review'}
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-navy-950 tabular-nums">
            {pendingNotes.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            {activeRole === 'cr' ? 'Section Approved Notes' : 'Approved Notes'}
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {approvedCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Open Reports</p>
          <p className="mt-2 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {openReportsCount}
          </p>
        </div>
      </div>

      {activeTab === 'pending' &&
        (pendingNotes.length > 0 ? (
          <div className="space-y-4">
            {pendingNotes.map((note, idx) => (
              <motion.article
                key={note.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.18,
                  delay: Math.min(idx * 0.03, 0.12),
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-300 sm:p-6"
              >
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {note.subjectCode} · {note.course} · Sem {note.semester}{' '}
                        · Sec {note.section} · Unit {note.unit}
                      </span>
                      <StatusIndicator status={note.status} />
                    </div>

                    <h3 className="font-display text-lg font-semibold text-navy-950">
                      {note.title}
                    </h3>
                    <p className="text-sm font-medium text-blue-700">
                      {note.subject}
                    </p>
                    <p className="text-sm leading-relaxed text-slate-600">
                      {note.description}
                    </p>
                    <p className="font-mono text-xs text-slate-500 tabular-nums">
                      Submitted by {note.authorName} ({note.authorCourse}) ·{' '}
                      {note.fileName} ({formatFileSize(note.fileSizeKb)}) ·{' '}
                      {note.createdAt}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => {
                        void downloadNote(note.id);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>PDF</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => onSelectNote(note.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-navy-900 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <span>Inspect</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => openRejectModal(note)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap shrink-0"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reject</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => {
                        void approveNote(note.id);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Approve</span>
                    </motion.button>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        ) : (
          <section className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-navy-900">
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-display text-base font-semibold text-navy-950">
              {activeRole === 'cr' && activeCr
                ? `No pending uploads for ${activeCr.course} · Sem ${activeCr.semester} · Sec ${activeCr.section}`
                : 'All pending uploads have been reviewed'}
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
              {activeRole === 'cr' && activeCr
                ? 'Only notes uploaded to your assigned course, semester, and section appear in your review queue.'
                : 'New student PDF submissions will appear here for Class Representative verification.'}
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={onNavigateBrowse}
                className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-navy-900 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Browse Approved Notes
              </button>
            </div>
          </section>
        ))}

      {activeTab === 'history' &&
        (moderatedNotes.length > 0 ? (
          <div className="space-y-3">
            {moderatedNotes.map((note, idx) => (
              <motion.article
                key={note.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.18,
                  delay: Math.min(idx * 0.025, 0.12),
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {note.subjectCode} · {note.course} · Sem {note.semester}{' '}
                        · Sec {note.section} · Unit {note.unit}
                      </span>
                      <StatusIndicator status={note.status} />
                    </div>
                    <h3 className="font-display text-base font-semibold text-navy-950">
                      {note.title}
                    </h3>
                    <p className="text-xs text-slate-500 tabular-nums">
                      Reviewed by {note.reviewedBy ?? 'CR'} on{' '}
                      {note.reviewedAt ?? note.createdAt}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectNote(note.id)}
                    className="inline-flex h-9 items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-navy-900 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <span>View Details</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {note.status === 'rejected' && note.rejectionReason && (
                  <div className="mt-3 rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-900">
                    <span className="font-semibold">Stored Reason: </span>
                    {note.rejectionReason}
                  </div>
                )}
              </motion.article>
            ))}
          </div>
        ) : (
          <section className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <h3 className="font-display text-base font-semibold text-navy-950">
              No moderation decisions yet
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
              Approved or rejected submissions in this queue will be logged
              here.
            </p>
          </section>
        ))}

      {activeTab === 'reports' &&
        (scopedReports.length > 0 ? (
          <div className="space-y-4">
            {scopedReports.map((report, idx) => (
              <motion.article
                key={report.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.18,
                  delay: Math.min(idx * 0.03, 0.12),
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                        <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{report.reason}</span>
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {report.noteCourse} · Sem {report.noteSemester} · Sec{' '}
                        {report.noteSection} · {report.createdAt}
                      </span>
                      {report.resolved ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>Resolved</span>
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-red-700">
                          Open
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-base font-semibold text-navy-950">
                      {report.noteTitle}
                    </h3>
                    {report.details && (
                      <p className="text-sm text-slate-600">{report.details}</p>
                    )}
                    <p className="text-xs text-slate-500">
                      Reported by {report.reportedByName}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectNote(report.noteId)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-navy-900 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <span>Inspect Note</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    {!report.resolved && (
                      <button
                        type="button"
                        onClick={() => {
                          void resolveReport(report.id);
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy-900 px-3 text-xs font-medium text-white hover:bg-navy-800 whitespace-nowrap shrink-0"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Mark Resolved</span>
                      </button>
                    )}
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        ) : (
          <section className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-navy-900">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-display text-base font-semibold text-navy-950">
              No student reports
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
              Any notes flagged by students for syllabus errors or low scan
              quality in this scope will appear here.
            </p>
          </section>
        ))}

      {activeTab === 'assignments' && activeRole === 'admin' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => {
              void handleAddCr(e);
            }}
            className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-base font-semibold text-navy-950">
                  Authorize CR &amp; Assign Section
                </h3>
                <p className="text-xs text-slate-500">
                  Only emails listed here can sign in through the Reviewer
                  portal.
                </p>
              </div>
            </div>

            {crFormError && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
              >
                {crFormError}
              </p>
            )}

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="new-cr-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  CR Full Name
                </label>
                <input
                  id="new-cr-name"
                  type="text"
                  required
                  value={newCrName}
                  onChange={(e) => setNewCrName(e.target.value)}
                  placeholder="e.g., Rohan Verma"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="new-cr-email"
                  className="block text-xs font-medium text-slate-700"
                >
                  Authorized Google / Email Address
                </label>
                <input
                  id="new-cr-email"
                  type="email"
                  required
                  value={newCrEmail}
                  onChange={(e) => setNewCrEmail(e.target.value)}
                  placeholder="e.g., rohan.verma@example.com"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="new-cr-course"
                  className="block text-xs font-medium text-slate-700"
                >
                  Course / Program
                </label>
                <select
                  id="new-cr-course"
                  value={newCrCourse}
                  onChange={(e) => setNewCrCourse(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
                >
                  {COURSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-cr-semester"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Semester
                  </label>
                  <select
                    id="new-cr-semester"
                    value={newCrSemester}
                    onChange={(e) => setNewCrSemester(Number(e.target.value))}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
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
                    htmlFor="new-cr-section"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Section
                  </label>
                  <select
                    id="new-cr-section"
                    value={newCrSection}
                    onChange={(e) => setNewCrSection(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
                  >
                    {SECTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        Section {sec}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={isAddingCr}
                className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-navy-900 px-4 text-sm font-medium text-white transition-colors hover:bg-navy-800 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {isAddingCr ? 'Saving...' : 'Authorize CR & Assign Section'}
              </button>
            </div>
          </form>

          <div className="space-y-4 lg:col-span-7">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Users className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <h3 className="font-display text-sm font-semibold text-navy-950">
                  Authorized Class Representatives ({crAssignments.length})
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                Enforced in Firestore security rules
              </span>
            </div>

            {crAssignments.length > 0 ? (
              <div className="space-y-3">
                {crAssignments.map((cr) => {
                  const crPending = notes.filter(
                    (n) => n.status === 'pending' && isNoteInCrScope(n, cr),
                  ).length;
                  return (
                    <article
                      key={cr.id}
                      className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-300"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <h4 className="font-display text-base font-semibold text-navy-950">
                            {cr.crName}
                          </h4>
                          <p className="font-mono text-xs text-slate-500">
                            {cr.crEmail} · {crPending} pending in section queue
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            void removeCrAssignment(cr.id);
                          }}
                          aria-label={`Revoke ${cr.crName}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Revoke</span>
                        </button>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
                        <div>
                          <label
                            htmlFor={`cr-course-${cr.id}`}
                            className="block text-[11px] font-medium text-slate-500"
                          >
                            Course
                          </label>
                          <select
                            id={`cr-course-${cr.id}`}
                            value={cr.course}
                            onChange={(e) => {
                              void updateCrAssignment(cr.id, {
                                course: e.target.value,
                              });
                            }}
                            className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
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
                            htmlFor={`cr-sem-${cr.id}`}
                            className="block text-[11px] font-medium text-slate-500"
                          >
                            Semester
                          </label>
                          <select
                            id={`cr-sem-${cr.id}`}
                            value={cr.semester}
                            onChange={(e) => {
                              void updateCrAssignment(cr.id, {
                                semester: Number(e.target.value),
                              });
                            }}
                            className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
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
                            htmlFor={`cr-sec-${cr.id}`}
                            className="block text-[11px] font-medium text-slate-500"
                          >
                            Section
                          </label>
                          <select
                            id={`cr-sec-${cr.id}`}
                            value={cr.section}
                            onChange={(e) => {
                              void updateCrAssignment(cr.id, {
                                section: e.target.value,
                              });
                            }}
                            className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
                          >
                            {SECTIONS.map((sec) => (
                              <option key={sec} value={sec}>
                                Section {sec}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <section className="rounded-xl border border-slate-200 bg-white p-10 text-center">
                <p className="text-sm font-medium text-navy-950">
                  No Class Representatives assigned yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Add a Class Representative&apos;s email on the left to allow
                  them to sign in to the Reviewer portal and moderate their
                  assigned section.
                </p>
              </section>
            )}
          </div>
        </div>
      )}

      <AnimatePresence>
        {rejectTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-modal-title"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onSubmit={(e) => {
                void handleRejectSubmit(e);
              }}
              className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3
                    id="reject-modal-title"
                    className="font-display text-lg font-bold text-navy-950"
                  >
                    Reject Note Submission
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {rejectTarget.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  aria-label="Close rejection dialog"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4">
                <label
                  htmlFor="rejection-reason"
                  className="block text-xs font-medium text-slate-700"
                >
                  Rejection Reason (visible to contributor)
                </label>
                <textarea
                  id="rejection-reason"
                  rows={4}
                  required
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Explain clearly what needs improvement (e.g., blurry scans, missing syllabus topics, wrong unit number)..."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                {rejectError && (
                  <p className="mt-1.5 text-xs font-medium text-red-700">
                    {rejectError}
                  </p>
                )}
              </div>

              <div className="mt-5 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex h-10 items-center rounded-lg bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700 whitespace-nowrap shrink-0"
                >
                  Confirm Rejection
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

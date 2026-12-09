import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Download,
  FileText,
  Flag,
  Link2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { StatusIndicator } from '../components/common/StatusIndicator';
import { useNotes } from '../context/NotesContext';
import { formatFileSize } from '../utils/pdfHelper';

interface NoteDetailsViewProps {
  noteId: string;
  onBack: () => void;
}

const REPORT_REASONS = [
  'Incorrect or Outdated Syllabus',
  'Blurry or Unreadable Pages',
  'Spam or Unrelated Document',
  'Copyright / Plagiarism Concern',
  'Inappropriate Content',
] as const;

export function NoteDetailsView({ noteId, onBack }: NoteDetailsViewProps) {
  const {
    notes,
    bookmarkedIds,
    toggleBookmark,
    downloadNote,
    submitReport,
    showToast,
  } = useNotes();

  const note = notes.find((n) => n.id === noteId);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');

  useEffect(() => {
    if (!isReportOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsReportOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isReportOpen]);

  if (!note) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <h2 className="font-display text-lg font-semibold text-navy-950">
          Note not found
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          The requested note may have been removed or is no longer available.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-medium text-white transition-colors hover:bg-navy-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Go Back</span>
        </button>
      </section>
    );
  }

  const isBookmarked = bookmarkedIds.includes(note.id);

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitReport(note.id, reportReason, reportDetails);
    setReportDetails('');
    setIsReportOpen(false);
  };

  const handleCopyShareLink = async () => {
    try {
      const shareUrl = `${window.location.origin}${window.location.pathname}?note=${encodeURIComponent(note.id)}`;
      await navigator.clipboard.writeText(shareUrl);
      showToast('Copied direct note link to clipboard', 'success');
    } catch {
      showToast('Copy the browser address bar URL to share this note', 'info');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              void handleCopyShareLink();
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Link2 className="h-4 w-4" aria-hidden="true" />
            <span>Share</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              void toggleBookmark(note.id);
            }}
            aria-pressed={isBookmarked}
            className={`inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              isBookmarked
                ? 'border-blue-600 bg-blue-50 text-blue-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {isBookmarked ? (
              <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Bookmark className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
          </motion.button>

          <button
            type="button"
            onClick={() => setIsReportOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 whitespace-nowrap shrink-0"
          >
            <Flag className="h-4 w-4" aria-hidden="true" />
            <span>Report</span>
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              void downloadNote(note.id);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-medium text-white transition-colors hover:bg-navy-800 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download PDF</span>
          </motion.button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <article className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono text-xs text-slate-500 tabular-nums">
                {note.subjectCode} · {note.course} · Semester {note.semester} ·
                Section {note.section} · Unit {note.unit}
              </p>
              <StatusIndicator status={note.status} />
            </div>

            <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl [text-wrap:balance]">
              {note.title}
            </h2>
            <p className="mt-1.5 text-base font-medium text-blue-700">
              {note.subject}
            </p>

            <dl className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-4">
              <div>
                <dt className="text-xs text-slate-500">Sem &amp; Section</dt>
                <dd className="mt-0.5 font-display text-base font-bold text-navy-950 tabular-nums">
                  Sem {note.semester} · Sec {note.section}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Unit</dt>
                <dd className="mt-0.5 font-display text-base font-bold text-navy-950 tabular-nums">
                  {note.unit}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Pages & Size</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-navy-950 tabular-nums">
                  {note.pageCount}p · {formatFileSize(note.fileSizeKb)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Downloads</dt>
                <dd className="mt-0.5 font-display text-base font-bold text-navy-950 tabular-nums">
                  {note.downloadCount}
                </dd>
              </div>
            </dl>

            <div className="mt-6 border-t border-slate-100 pt-6">
              <h3 className="font-display text-sm font-semibold text-navy-950">
                Topic Scope & Overview
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 sm:text-base">
                {note.description}
              </p>
            </div>

            {note.status === 'rejected' && note.rejectionReason && (
              <div className="mt-6 rounded-xl border border-red-200 bg-red-50/70 p-4">
                <p className="text-xs font-semibold text-red-800">
                  Class Representative Rejection Feedback
                </p>
                <p className="mt-1 text-sm text-red-900">
                  {note.rejectionReason}
                </p>
              </div>
            )}

            <div className="mt-6 border-t border-slate-100 pt-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-sm font-semibold text-navy-950">
                  Attached PDF Document
                </h3>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {note.fileName}
                </span>
              </div>

              <div className="mt-3 flex flex-col items-start justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-navy-900">
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-medium text-navy-950">
                      {note.fileName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {note.storageMode === 'storage'
                        ? 'Stored in Firebase Storage · ready for download'
                        : 'Stored online in Cloud Firestore · ready for download'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void downloadNote(note.id);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-navy-900 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download File</span>
                </button>
              </div>
            </div>
          </article>
        </div>

        <aside className="space-y-5 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-display text-sm font-semibold text-navy-950">
              Document Information
            </h3>

            <dl className="mt-4 space-y-3.5 text-sm">
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                <dt className="text-slate-500">Contributor</dt>
                <dd className="text-right font-medium text-navy-950">
                  {note.authorName}
                  <span className="block text-xs font-normal text-slate-500">
                    {note.authorCourse}
                  </span>
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
                <dt className="text-slate-500">Course &amp; Section</dt>
                <dd className="text-right text-xs font-medium text-slate-800 tabular-nums">
                  {note.course} · Sem {note.semester} · Sec {note.section}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
                <dt className="text-slate-500">Uploaded</dt>
                <dd className="font-mono text-xs text-slate-700 tabular-nums">
                  {note.createdAt}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
                <dt className="text-slate-500">Reviewed By</dt>
                <dd className="text-right text-xs font-medium text-slate-800">
                  {note.reviewedBy ?? 'Awaiting CR Review'}
                </dd>
              </div>

              {note.reviewedAt && (
                <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
                  <dt className="text-slate-500">Reviewed Date</dt>
                  <dd className="font-mono text-xs text-slate-700 tabular-nums">
                    {note.reviewedAt}
                  </dd>
                </div>
              )}

              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Downloads</dt>
                <dd className="font-mono text-sm font-semibold text-navy-950 tabular-nums">
                  {note.downloadCount}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>

      <AnimatePresence>
        {isReportOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-modal-title"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onSubmit={(e) => {
                void handleReportSubmit(e);
              }}
              className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3
                    id="report-modal-title"
                    className="font-display text-lg font-bold text-navy-950"
                  >
                    Report Inappropriate Note
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Flagged notes are reviewed by Class Representatives and
                    Admins.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsReportOpen(false)}
                  aria-label="Close report dialog"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="report-reason"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Reason
                  </label>
                  <select
                    id="report-reason"
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
                  >
                    {REPORT_REASONS.map((reason) => (
                      <option key={reason} value={reason}>
                        {reason}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="report-details"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Additional Details (Optional)
                  </label>
                  <textarea
                    id="report-details"
                    rows={3}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Describe page numbers or syllabus discrepancy..."
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsReportOpen(false)}
                  className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex h-10 items-center rounded-lg bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700 whitespace-nowrap shrink-0"
                >
                  Submit Report
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

import {
  ArrowRight,
  Bookmark,
  BookmarkX,
  Download,
  FileCheck2,
  Pencil,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import { StatusIndicator } from '../components/common/StatusIndicator';
import { useNotes } from '../context/NotesContext';
import { COURSES, SECTIONS, SEMESTERS, UNITS } from '../data/sampleNotes';
import type { AcademicNote } from '../types/note';
import { formatFileSize } from '../utils/pdfHelper';

interface MyLibraryViewProps {
  onNavigateBrowse: () => void;
  onNavigateUpload: () => void;
  onSelectNote: (noteId: string) => void;
}

type LibraryTab = 'uploads' | 'bookmarks';

export function MyLibraryView({
  onNavigateBrowse,
  onNavigateUpload,
  onSelectNote,
}: MyLibraryViewProps) {
  const {
    notes,
    bookmarkedIds,
    currentUserId,
    toggleBookmark,
    downloadNote,
    updateMyNote,
    deleteMyNote,
  } = useNotes();

  const [activeTab, setActiveTab] = useState<LibraryTab>('uploads');
  const [editTarget, setEditTarget] = useState<AcademicNote | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editSubjectCode, setEditSubjectCode] = useState('');
  const [editCourse, setEditCourse] = useState<string>(COURSES[0]);
  const [editSemester, setEditSemester] = useState<number>(4);
  const [editSection, setEditSection] = useState<string>('A');
  const [editUnit, setEditUnit] = useState<number>(1);
  const [editDescription, setEditDescription] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const uploadedNotes = useMemo(
    () => notes.filter((n) => n.authorId === currentUserId),
    [notes, currentUserId],
  );

  const bookmarkedNotes = useMemo(
    () => notes.filter((n) => bookmarkedIds.includes(n.id)),
    [notes, bookmarkedIds],
  );

  const openEditModal = (note: AcademicNote) => {
    setEditTarget(note);
    setEditTitle(note.title);
    setEditSubject(note.subject);
    setEditSubjectCode(note.subjectCode);
    setEditCourse(note.course);
    setEditSemester(note.semester);
    setEditSection(note.section);
    setEditUnit(note.unit);
    setEditDescription(note.description);
    setEditError(null);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    if (editTitle.trim().length < 5) {
      setEditError('Title must be at least 5 characters.');
      return;
    }
    if (editSubject.trim().length < 2) {
      setEditError('Subject name is required.');
      return;
    }
    if (editDescription.trim().length < 15) {
      setEditError('Topics description must be at least 15 characters.');
      return;
    }

    setEditError(null);
    setIsSavingEdit(true);
    try {
      await updateMyNote(editTarget.id, {
        title: editTitle,
        subject: editSubject,
        subjectCode: editSubjectCode,
        course: editCourse,
        semester: editSemester,
        section: editSection,
        unit: editUnit,
        description: editDescription,
      });
      setEditTarget(null);
    } finally {
      setIsSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-950">
            My Academic Library
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Manage your uploaded PDFs, track CR review status, and access your
            private bookmarked notes.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Library sections"
          className="inline-flex self-start rounded-lg border border-slate-200 bg-white p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'uploads'}
            onClick={() => setActiveTab('uploads')}
            className="relative rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums"
          >
            {activeTab === 'uploads' && (
              <motion.span
                layoutId="library-tab-active"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 rounded-md bg-navy-900"
                aria-hidden="true"
              />
            )}
            <span
              className={`relative z-10 ${
                activeTab === 'uploads'
                  ? 'text-white'
                  : 'text-slate-600 hover:text-navy-950'
              }`}
            >
              Uploaded Notes ({uploadedNotes.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bookmarks'}
            onClick={() => setActiveTab('bookmarks')}
            className="relative rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums"
          >
            {activeTab === 'bookmarks' && (
              <motion.span
                layoutId="library-tab-active"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 rounded-md bg-navy-900"
                aria-hidden="true"
              />
            )}
            <span
              className={`relative z-10 ${
                activeTab === 'bookmarks'
                  ? 'text-white'
                  : 'text-slate-600 hover:text-navy-950'
              }`}
            >
              Bookmarked ({bookmarkedNotes.length})
            </span>
          </button>
        </div>
      </div>

      {activeTab === 'uploads' ? (
        uploadedNotes.length > 0 ? (
          <div className="space-y-4">
            {uploadedNotes.map((note, idx) => (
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
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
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
                    <p className="font-mono text-xs text-slate-500 tabular-nums">
                      {note.fileName} · {formatFileSize(note.fileSizeKb)} ·
                      Submitted {note.createdAt}
                    </p>
                  </div>

                  <div className="flex flex-wrap shrink-0 items-center gap-2">
                    {note.status !== 'approved' && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(note)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {note.status === 'rejected'
                              ? 'Edit & Resubmit'
                              : 'Edit'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void deleteMyNote(note.id);
                          }}
                          aria-label={`Delete ${note.title}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-red-700 transition-colors hover:border-red-200 hover:bg-red-50 whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </>
                    )}
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => onSelectNote(note.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-navy-900 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <span>View Details</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </motion.button>
                  </div>
                </div>

                {note.status === 'rejected' && note.rejectionReason && (
                  <div className="mt-4 rounded-lg border border-red-200 bg-red-50/70 p-3.5">
                    <p className="text-xs font-semibold text-red-800">
                      Rejection Feedback ({note.reviewedBy ?? 'CR'})
                    </p>
                    <p className="mt-1 text-sm text-red-900">
                      {note.rejectionReason}
                    </p>
                  </div>
                )}
              </motion.article>
            ))}
          </div>
        ) : (
          <section className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-navy-900">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-display text-base font-semibold text-navy-950">
              No uploaded notes yet
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
              Share your unit-wise lecture notes with your classmates. Once
              submitted, you can track CR review status here.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={onNavigateUpload}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-medium text-white transition-colors hover:bg-navy-800 whitespace-nowrap shrink-0"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Upload Notes</span>
              </button>
            </div>
          </section>
        )
      ) : bookmarkedNotes.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {bookmarkedNotes.map((note, idx) => (
            <motion.article
              key={note.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.18,
                delay: Math.min(idx * 0.03, 0.12),
                ease: [0.16, 1, 0.3, 1],
              }}
              whileHover={{ y: -2 }}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-300 hover:shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {note.subjectCode} · {note.course} · Sem {note.semester} ·
                    Sec {note.section} · Unit {note.unit}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void toggleBookmark(note.id);
                    }}
                    aria-label={`Remove ${note.title} from bookmarks`}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 whitespace-nowrap shrink-0"
                  >
                    <BookmarkX className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>

                <h3 className="mt-2 font-display text-lg font-semibold text-navy-950">
                  {note.title}
                </h3>
                <p className="mt-1 text-sm font-medium text-blue-700">
                  {note.subject}
                </p>
                <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                  {note.description}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    void downloadNote(note.id);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onSelectNote(note.id)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy-900 px-3 text-xs font-medium text-white transition-colors hover:bg-navy-800 whitespace-nowrap shrink-0"
                >
                  <span>View Details</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </motion.button>
              </div>
            </motion.article>
          ))}
        </div>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-navy-900">
            <Bookmark className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="mt-4 font-display text-base font-semibold text-navy-950">
            No bookmarked notes yet
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            Save approved lecture handouts from Browse Notes for quick access
            during mid-term and end-term preparation.
          </p>
          <div className="mt-5">
            <button
              type="button"
              onClick={onNavigateBrowse}
              className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-navy-900 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Browse Notes
            </button>
          </div>
        </section>
      )}

      <AnimatePresence>
        {editTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-note-title"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onSubmit={(e) => {
                void handleSaveEdit(e);
              }}
              className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3
                    id="edit-note-title"
                    className="font-display text-lg font-bold text-navy-950"
                  >
                    {editTarget.status === 'rejected'
                      ? 'Edit & Resubmit Note'
                      : 'Edit Pending Note'}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Updating sends the note back to Pending Review for your
                    section CR.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  aria-label="Close edit dialog"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {editError && (
                <p
                  role="alert"
                  className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                >
                  {editError}
                </p>
              )}

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="edit-note-title-input"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Note Title
                  </label>
                  <input
                    id="edit-note-title-input"
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-note-subject"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Subject
                  </label>
                  <input
                    id="edit-note-subject"
                    type="text"
                    required
                    value={editSubject}
                    onChange={(e) => setEditSubject(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-note-code"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Course Code
                  </label>
                  <input
                    id="edit-note-code"
                    type="text"
                    value={editSubjectCode}
                    onChange={(e) => setEditSubjectCode(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-note-course"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Course
                  </label>
                  <select
                    id="edit-note-course"
                    value={editCourse}
                    onChange={(e) => setEditCourse(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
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
                    htmlFor="edit-note-sem"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Semester
                  </label>
                  <select
                    id="edit-note-sem"
                    value={editSemester}
                    onChange={(e) => setEditSemester(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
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
                    htmlFor="edit-note-sec"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Section
                  </label>
                  <select
                    id="edit-note-sec"
                    value={editSection}
                    onChange={(e) => setEditSection(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
                  >
                    {SECTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        Section {sec}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-note-unit"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Unit
                  </label>
                  <select
                    id="edit-note-unit"
                    value={editUnit}
                    onChange={(e) => setEditUnit(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        Unit {u}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="edit-note-desc"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Topics Covered
                  </label>
                  <textarea
                    id="edit-note-desc"
                    rows={3}
                    required
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="inline-flex h-10 items-center rounded-lg bg-navy-900 px-4 text-sm font-medium text-white hover:bg-navy-800 disabled:opacity-60"
                >
                  {isSavingEdit ? 'Saving...' : 'Save & Resubmit'}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

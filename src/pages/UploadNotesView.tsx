import { ArrowLeft, CheckCircle2, FileText, FileUp, X } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import { useNotes } from '../context/NotesContext';
import { COURSES, SECTIONS, SEMESTERS, UNITS } from '../data/sampleNotes';
import { formatFileSize, validatePdfFile } from '../utils/pdfHelper';

interface UploadNotesViewProps {
  onBackToBrowse: () => void;
  onSubmitted: () => void;
}

export function UploadNotesView({
  onBackToBrowse,
  onSubmitted,
}: UploadNotesViewProps) {
  const { studentProfile, openProfileModal, uploadNote } = useNotes();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [course, setCourse] = useState<string>(studentProfile.course);
  const [semester, setSemester] = useState<number>(studentProfile.semester);
  const [section, setSection] = useState<string>(studentProfile.section);
  const [unit, setUnit] = useState<number>(1);
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isValidatingFile, setIsValidatingFile] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setCourse(studentProfile.course);
    setSemester(studentProfile.semester);
    setSection(studentProfile.section);
  }, [studentProfile.course, studentProfile.semester, studentProfile.section]);

  // Prevent Chrome from navigating to a dropped local file:// URL if dropped outside the box
  useEffect(() => {
    const preventWindowDrop = (e: globalThis.DragEvent) => {
      e.preventDefault();
    };
    window.addEventListener('dragover', preventWindowDrop);
    window.addEventListener('drop', preventWindowDrop);
    return () => {
      window.removeEventListener('dragover', preventWindowDrop);
      window.removeEventListener('drop', preventWindowDrop);
    };
  }, []);

  const validateAndSetFile = async (file: File | undefined) => {
    if (!file) return;
    setIsValidatingFile(true);
    setErrorMsg(null);
    try {
      const result = await validatePdfFile(file);
      if (result.valid === false) {
        setSelectedFile(null);
        setErrorMsg(result.error);
        return;
      }
      setSelectedFile(result.file);
    } catch {
      setSelectedFile(null);
      setErrorMsg(
        'Browser blocked access to the selected file. Please verify file permissions and try again.',
      );
    } finally {
      setIsValidatingFile(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    void validateAndSetFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void validateAndSetFile(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!title.trim() || title.trim().length < 5) {
      setErrorMsg('Please enter a descriptive note title (at least 5 characters).');
      return;
    }
    if (!subject.trim()) {
      setErrorMsg('Please enter the subject name.');
      return;
    }
    if (!description.trim() || description.trim().length < 15) {
      setErrorMsg(
        'Please provide a brief syllabus summary (at least 15 characters).',
      );
      return;
    }
    if (!selectedFile) {
      setErrorMsg('Please attach a PDF document before submitting.');
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await uploadNote({
        title,
        subject,
        subjectCode,
        course,
        semester,
        section,
        unit,
        description,
        file: selectedFile,
      });
      onSubmitted();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to upload PDF online. Please check your connection and try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-950">
            Submit Academic Notes
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Upload unit-wise PDF notes for Class Representative review before
            campus publication.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToBrowse}
          className="inline-flex h-10 items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Browse</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-navy-950">
                Note Metadata
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Accurate course, semester, and section details route your notes
                to the right Class Representative.
              </p>
            </div>
            <button
              type="button"
              onClick={openProfileModal}
              className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-50 whitespace-nowrap shrink-0"
            >
              {studentProfile.isConfigured
                ? `Profile: ${studentProfile.course} · Sem ${studentProfile.semester} · Sec ${studentProfile.section}`
                : 'Set Student Profile'}
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="upload-title"
                className="block text-xs font-medium text-slate-700"
              >
                Note Title
              </label>
              <input
                id="upload-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Unit 3: Normalization & Functional Dependencies"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="upload-subject"
                className="block text-xs font-medium text-slate-700"
              >
                Subject Name
              </label>
              <input
                id="upload-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Database Management Systems"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="upload-code"
                className="block text-xs font-medium text-slate-700"
              >
                Course Code
              </label>
              <input
                id="upload-code"
                type="text"
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value)}
                placeholder="e.g., BCSC 1010"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="upload-course"
                className="block text-xs font-medium text-slate-700"
              >
                Course / Program
              </label>
              <select
                id="upload-course"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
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
                htmlFor="upload-semester"
                className="block text-xs font-medium text-slate-700"
              >
                Semester
              </label>
              <select
                id="upload-semester"
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value))}
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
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
                htmlFor="upload-section"
                className="block text-xs font-medium text-slate-700"
              >
                Section
              </label>
              <select
                id="upload-section"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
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
                htmlFor="upload-unit"
                className="block text-xs font-medium text-slate-700"
              >
                Syllabus Unit
              </label>
              <select
                id="upload-unit"
                value={unit}
                onChange={(e) => setUnit(Number(e.target.value))}
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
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
                htmlFor="upload-description"
                className="block text-xs font-medium text-slate-700"
              >
                Topics Covered
              </label>
              <textarea
                id="upload-description"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Summarize key topics, derivations, diagrams, or question banks included in this PDF..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div>
            <h3 className="font-display text-base font-semibold text-navy-950">
              PDF Document
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Upload clear lecture handouts or legible scanned notes (PDF, max
              15 MB).
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className="sr-only"
              id="pdf-file-input"
            />

            {!selectedFile ? (
              <div
                onDragEnter={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(false);
                }}
                onDrop={handleDrop}
                className={`mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-12 text-center transition-colors ${
                  isDragging
                    ? 'border-blue-600 bg-blue-50/60'
                    : 'border-slate-300 bg-slate-50'
                }`}
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-navy-900 shadow-xs">
                  <FileUp className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-medium text-navy-950">
                  {isValidatingFile
                    ? 'Verifying PDF document...'
                    : 'Drag and drop your PDF here'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  or select a PDF file from your device
                </p>
                <label
                  htmlFor="pdf-file-input"
                  className={`mt-4 inline-flex h-9 cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-navy-900 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 ${
                    isValidatingFile ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  Choose PDF File
                </label>
              </div>
            ) : (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-700 shadow-xs">
                      <FileText className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-semibold text-navy-950">
                        {selectedFile.name}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-emerald-700 tabular-nums">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          Ready ·{' '}
                          {formatFileSize(
                            Math.max(1, Math.round(selectedFile.size / 1024)),
                          )}
                        </span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                      }
                    }}
                    aria-label="Remove selected PDF"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-red-600"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 space-y-4 border-t border-slate-100 pt-5">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs font-medium text-slate-500">
                Catalog Preview
              </p>
              <p className="mt-1.5 font-mono text-xs text-slate-500 tabular-nums">
                {(subjectCode.trim() || 'COURSE').toUpperCase()} · {course} ·
                Sem {semester} · Sec {section} · Unit {unit}
              </p>
              <p className="mt-1 truncate font-display text-sm font-semibold text-navy-950">
                {title.trim() || 'Your Note Title'}
              </p>
              <p className="truncate text-xs font-medium text-blue-700">
                {subject.trim() || 'Subject Name'}
              </p>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-navy-900 px-5 text-sm font-medium text-white transition-colors hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSubmitting
                ? 'Uploading PDF to Cloud...'
                : 'Submit Notes for CR Review'}
            </button>
            <p className="text-center text-xs text-slate-500">
              Submitted PDFs are saved online and appear in My Library with
              Pending Review status.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}

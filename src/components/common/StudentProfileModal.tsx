import { UserCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNotes } from '../../context/NotesContext';
import { COURSES, SECTIONS, SEMESTERS } from '../../data/sampleNotes';

export function StudentProfileModal() {
  const {
    studentProfile,
    isProfileModalOpen,
    closeProfileModal,
    updateStudentProfile,
  } = useNotes();

  const [name, setName] = useState(studentProfile.name);
  const [course, setCourse] = useState(studentProfile.course);
  const [semester, setSemester] = useState(studentProfile.semester);
  const [section, setSection] = useState(studentProfile.section);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isProfileModalOpen) {
      setName(studentProfile.name);
      setCourse(studentProfile.course);
      setSemester(studentProfile.semester);
      setSection(studentProfile.section);
      setErrorMsg(null);
    }
  }, [isProfileModalOpen, studentProfile]);

  useEffect(() => {
    if (!isProfileModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeProfileModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isProfileModalOpen, closeProfileModal]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    await updateStudentProfile({
      name,
      course,
      semester,
      section,
    });
  };

  return (
    <AnimatePresence>
      {isProfileModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-profile-title"
        >
          <motion.form
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onSubmit={(e) => {
              void handleSubmit(e);
            }}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                  <UserCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="student-profile-title"
                    className="font-display text-lg font-bold text-navy-950"
                  >
                    {studentProfile.isConfigured
                      ? 'Update Student Profile'
                      : 'Create Student Profile'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Set your GLA University course, semester, and section.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeProfileModal}
                aria-label="Close profile dialog"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              >
                {errorMsg}
              </div>
            )}

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Student Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Avanish Kumar"
                  className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-course"
                  className="block text-xs font-medium text-slate-700"
                >
                  Course / Branch
                </label>
                <select
                  id="profile-course"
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="profile-semester"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Semester
                  </label>
                  <select
                    id="profile-semester"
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
                    htmlFor="profile-section"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Section
                  </label>
                  <select
                    id="profile-section"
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
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={closeProfileModal}
                className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex h-10 items-center rounded-lg bg-navy-900 px-4 text-sm font-medium text-white hover:bg-navy-800 whitespace-nowrap shrink-0"
              >
                Save Profile
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

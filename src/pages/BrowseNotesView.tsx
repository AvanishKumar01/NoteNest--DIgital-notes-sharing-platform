import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Download,
  FileText,
  GraduationCap,
  RotateCcw,
  Search,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { useNotes } from '../context/NotesContext';
import { SECTIONS, SEMESTERS, UNITS } from '../data/sampleNotes';
import type { NoteFilterState } from '../types/note';
import { formatFileSize } from '../utils/pdfHelper';

interface BrowseNotesViewProps {
  onNavigateUpload: () => void;
  onSelectNote: (noteId: string) => void;
}

type SortOption = 'downloads' | 'newest' | 'semester';

const HERO_IMAGE_SRC =
  '/src/assets/images/hero_gla_academic_library_1796797552786.jpg';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

export function BrowseNotesView({
  onNavigateUpload,
  onSelectNote,
}: BrowseNotesViewProps) {
  const { notes, bookmarkedIds, toggleBookmark, downloadNote } = useNotes();

  const [filters, setFilters] = useState<NoteFilterState>({
    query: '',
    semester: 'all',
    section: 'all',
    unit: 'all',
  });
  const [sortBy, setSortBy] = useState<SortOption>('downloads');
  const [heroImageError, setHeroImageError] = useState(false);

  const approvedNotes = useMemo(
    () => notes.filter((n) => n.status === 'approved'),
    [notes],
  );

  const totalDownloads = useMemo(
    () => approvedNotes.reduce((sum, n) => sum + n.downloadCount, 0),
    [approvedNotes],
  );

  const filteredNotes = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    const list = approvedNotes.filter((note) => {
      if (filters.semester !== 'all' && note.semester !== filters.semester) {
        return false;
      }
      if (filters.section !== 'all' && note.section !== filters.section) {
        return false;
      }
      if (filters.unit !== 'all' && note.unit !== filters.unit) {
        return false;
      }
      if (!q) return true;
      return (
        note.title.toLowerCase().includes(q) ||
        note.subject.toLowerCase().includes(q) ||
        note.subjectCode.toLowerCase().includes(q) ||
        note.course.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'downloads') return b.downloadCount - a.downloadCount;
      if (sortBy === 'newest') return b.createdAt.localeCompare(a.createdAt);
      if (a.semester !== b.semester) return a.semester - b.semester;
      return a.unit - b.unit;
    });
  }, [approvedNotes, filters, sortBy]);

  const hasActiveFilters =
    filters.query.trim() !== '' ||
    filters.semester !== 'all' ||
    filters.section !== 'all' ||
    filters.unit !== 'all';

  const resetFilters = () => {
    setFilters({ query: '', semester: 'all', section: 'all', unit: 'all' });
  };

  return (
    <div className="space-y-7">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-navy-950 text-white">
        <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="relative flex flex-col justify-between p-6 sm:p-8 lg:col-span-7 lg:p-10">
            <div className="space-y-3">
              <p className="text-xs font-medium tracking-wide text-blue-300">
                GLA University Academic Archive
              </p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-[2rem] lg:leading-tight [text-wrap:balance]">
                Peer-reviewed lecture notes organized by semester, section, and unit
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                Search Class Representative verified PDFs across core
                courses, bookmark key handouts for exams, and generate AI
                revision summaries.
              </p>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-6 border-t border-white/10 pt-5">
              <div>
                <p className="font-display text-2xl font-bold text-white tabular-nums">
                  {approvedNotes.length}
                </p>
                <p className="text-xs text-slate-300">Approved Notes</p>
              </div>
              <div className="h-8 w-px bg-white/15" aria-hidden="true" />
              <div>
                <p className="font-display text-2xl font-bold text-white tabular-nums">
                  {bookmarkedIds.length}
                </p>
                <p className="text-xs text-slate-300">Saved in Library</p>
              </div>
              <div className="h-8 w-px bg-white/15" aria-hidden="true" />
              <div>
                <p className="font-display text-2xl font-bold text-white tabular-nums">
                  {totalDownloads}
                </p>
                <p className="text-xs text-slate-300">Total Downloads</p>
              </div>
            </div>
          </div>

          <div className="relative min-h-[210px] bg-navy-900 lg:col-span-5 lg:min-h-full">
            {!heroImageError ? (
              <img
                src={HERO_IMAGE_SRC}
                alt="GLA University modern engineering study library"
                referrerPolicy="no-referrer"
                onError={() => setHeroImageError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-navy-900 via-navy-800 to-blue-900 p-8 text-center">
                <GraduationCap
                  className="h-10 w-10 text-blue-300"
                  aria-hidden="true"
                />
                <p className="mt-3 font-display text-sm font-semibold text-white">
                  NoteNest Academic Repository
                </p>
              </div>
            )}
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/20 to-transparent lg:bg-gradient-to-r lg:from-navy-950/55 lg:via-transparent lg:to-transparent"
              aria-hidden="true"
            />
            <div className="absolute right-4 bottom-4 left-4 flex items-center justify-between text-xs text-slate-200">
              <span>Verified by Section CRs</span>
              <span className="font-mono tabular-nums">Sem 1 – 8</span>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-label="Search and filter notes"
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <label htmlFor="notes-search" className="sr-only">
              Search by subject or title
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="notes-search"
              type="search"
              value={filters.query}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, query: e.target.value }))
              }
              placeholder="Search by title, subject, or course code..."
              className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="section-filter" className="sr-only">
              Filter by section
            </label>
            <select
              id="section-filter"
              value={filters.section}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, section: e.target.value }))
              }
              className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="all">All Sections</option>
              {SECTIONS.map((sec) => (
                <option key={sec} value={sec}>
                  Section {sec}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="unit-filter" className="sr-only">
              Filter by unit
            </label>
            <select
              id="unit-filter"
              value={filters.unit}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  unit:
                    e.target.value === 'all' ? 'all' : Number(e.target.value),
                }))
              }
              className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="all">All Units</option>
              {UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  Unit {unit}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="sort-select" className="sr-only">
              Sort notes
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="downloads">Most Downloaded</option>
              <option value="newest">Newest First</option>
              <option value="semester">Semester & Unit</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, semester: 'all' }))}
            className="relative rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            {filters.semester === 'all' && (
              <motion.span
                layoutId="browse-sem-active"
                transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                className="absolute inset-0 rounded-lg bg-navy-900"
                aria-hidden="true"
              />
            )}
            <span
              className={`relative z-10 ${
                filters.semester === 'all'
                  ? 'text-white'
                  : 'text-slate-600 hover:text-navy-950'
              }`}
            >
              All Semesters
            </span>
          </button>

          {SEMESTERS.map((sem) => {
            const isSelected = filters.semester === sem;
            return (
              <button
                key={sem}
                type="button"
                onClick={() =>
                  setFilters((prev) => ({ ...prev, semester: sem }))
                }
                className="relative rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums"
              >
                {isSelected && (
                  <motion.span
                    layoutId="browse-sem-active"
                    transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                    className="absolute inset-0 rounded-lg bg-navy-900"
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
                  Sem {sem}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <p className="tabular-nums">
            Showing {filteredNotes.length} of {approvedNotes.length} approved
            notes
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 font-medium text-blue-700 transition-colors hover:text-navy-900 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset filters</span>
            </button>
          )}
        </div>
      </section>

      {filteredNotes.length > 0 ? (
        <section
          aria-label="Approved academic notes"
          className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
        >
          {filteredNotes.map((note, idx) => {
            const isBookmarked = bookmarkedIds.includes(note.id);
            return (
              <motion.article
                key={note.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.2,
                  delay: Math.min(idx * 0.03, 0.15),
                  ease: [0.16, 1, 0.3, 1],
                }}
                whileHover={{ y: -2 }}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors duration-150 hover:border-blue-300 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-slate-500 tabular-nums">
                      <span>{note.subjectCode}</span>
                      <span aria-hidden="true">·</span>
                      <span>Sem {note.semester}</span>
                      <span aria-hidden="true">·</span>
                      <span>Sec {note.section}</span>
                      <span aria-hidden="true">·</span>
                      <span>Unit {note.unit}</span>
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.88 }}
                      onClick={() => {
                        void toggleBookmark(note.id);
                      }}
                      aria-label={
                        isBookmarked
                          ? `Remove ${note.title} from bookmarks`
                          : `Bookmark ${note.title}`
                      }
                      aria-pressed={isBookmarked}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        isBookmarked
                          ? 'border-blue-200 bg-blue-50 text-blue-700'
                          : 'border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-navy-900'
                      }`}
                    >
                      {isBookmarked ? (
                        <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Bookmark className="h-4 w-4" aria-hidden="true" />
                      )}
                    </motion.button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectNote(note.id)}
                    className="mt-2.5 block text-left"
                  >
                    <h3 className="font-display text-lg font-semibold leading-snug text-navy-950 transition-colors group-hover:text-blue-700">
                      {note.title}
                    </h3>
                  </button>

                  <p className="mt-1 text-sm font-medium text-blue-700">
                    {note.subject}
                    <span className="font-normal text-slate-500">
                      {' '}
                      · {note.course}
                    </span>
                  </p>

                  <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600">
                    {note.description}
                  </p>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 font-display text-[10px] font-bold text-navy-900">
                        {getInitials(note.authorName)}
                      </span>
                      <span className="truncate font-medium text-slate-700">
                        {note.authorName}
                      </span>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 font-mono tabular-nums">
                      <FileText className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      <span>
                        {note.pageCount}p · {formatFileSize(note.fileSizeKb)}
                      </span>
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => {
                        void downloadNote(note.id);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 tabular-nums"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Download ({note.downloadCount})</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => onSelectNote(note.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy-900 px-3 text-xs font-medium text-white transition-colors hover:bg-navy-800 whitespace-nowrap shrink-0"
                    >
                      <span>View Details</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </motion.button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-navy-900">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="mt-4 font-display text-base font-semibold text-navy-950">
            {approvedNotes.length === 0
              ? 'No approved notes published yet'
              : 'No matching notes found'}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            {approvedNotes.length === 0
              ? 'Upload the first PDF note for your course and section. Once your Class Representative approves it, it will appear here for everyone.'
              : 'No approved notes match your current search or semester, section, and unit filter. Try clearing your filters or upload notes for this unit.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={onNavigateUpload}
              className="inline-flex h-10 items-center rounded-lg bg-navy-900 px-4 text-sm font-medium text-white transition-colors hover:bg-navy-800 whitespace-nowrap shrink-0"
            >
              Upload Notes
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

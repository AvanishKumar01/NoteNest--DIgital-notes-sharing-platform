import {
  BookOpen,
  ClipboardCheck,
  FolderHeart,
  GraduationCap,
  LogOut,
  Upload,
  UserCog,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isNoteInCrScope, useNotes } from '../../context/NotesContext';
import type { NavigationSection } from '../../types/note';

interface SidebarProps {
  activeSection: NavigationSection;
  onNavigate: (section: NavigationSection) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  id: Exclude<NavigationSection, 'details'>;
  label: string;
  description: string;
  icon: typeof BookOpen;
}

const BASE_NAV_ITEMS: NavItem[] = [
  {
    id: 'browse',
    label: 'Browse Notes',
    description: 'Approved course materials',
    icon: BookOpen,
  },
  {
    id: 'upload',
    label: 'Upload Notes',
    description: 'Submit PDF for review',
    icon: Upload,
  },
  {
    id: 'library',
    label: 'My Library',
    description: 'Uploads & bookmarks',
    icon: FolderHeart,
  },
  {
    id: 'review',
    label: 'CR & Admin',
    description: 'Section review & CR roles',
    icon: ClipboardCheck,
  },
];

export function Sidebar({
  activeSection,
  onNavigate,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const {
    notes,
    activeRole,
    studentProfile,
    activeCr,
    currentUserName,
    openProfileModal,
    logout,
  } = useNotes();

  const canAccessReview = activeRole === 'cr' || activeRole === 'admin';
  const navItems = canAccessReview
    ? BASE_NAV_ITEMS
    : BASE_NAV_ITEMS.filter((item) => item.id !== 'review');

  const pendingCount = notes.filter((n) => {
    if (n.status !== 'pending') return false;
    if (activeRole === 'cr') return isNoteInCrScope(n, activeCr);
    return activeRole === 'admin';
  }).length;

  const handleSelect = (section: NavigationSection) => {
    onNavigate(section);
    onCloseMobile();
  };

  const renderSidebarContent = (instancePrefix: string) => (
    <div className="flex h-full flex-col bg-navy-950 text-white">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-6">
        <button
          type="button"
          onClick={() => handleSelect('browse')}
          className="flex items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm shadow-blue-950/40">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
              NoteNest
            </span>
            <span className="block text-xs text-slate-300 whitespace-nowrap">
              GLA Academic Repository
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav
        aria-label="Primary navigation"
        className="flex-1 space-y-1.5 px-3 py-5"
      >
        <p className="px-3 pb-2 text-xs font-medium text-slate-400">
          Workspace
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeSection === item.id ||
            (activeSection === 'details' && item.id === 'browse');

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className="group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
            >
              {isActive && (
                <motion.span
                  layoutId={`${instancePrefix}-active-nav`}
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-0 rounded-lg bg-blue-600 shadow-sm shadow-blue-950/30"
                  aria-hidden="true"
                />
              )}
              {!isActive && (
                <span
                  className="absolute inset-0 rounded-lg bg-white/0 transition-colors duration-150 group-hover:bg-white/8"
                  aria-hidden="true"
                />
              )}

              <Icon
                className={`relative z-10 h-4 w-4 shrink-0 transition-colors ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-400 group-hover:text-slate-200'
                }`}
                aria-hidden="true"
              />
              <span className="relative z-10 min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span
                    className={`text-sm font-medium whitespace-nowrap truncate ${
                      isActive ? 'text-white' : 'text-slate-200'
                    }`}
                  >
                    {item.id === 'review' && activeRole === 'cr'
                      ? 'CR Review Queue'
                      : item.label}
                  </span>
                  {item.id === 'review' && pendingCount > 0 && (
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        isActive ? 'text-blue-100' : 'text-blue-300'
                      }`}
                    >
                      {pendingCount}
                    </span>
                  )}
                </span>
                <span
                  className={`block text-xs truncate ${
                    isActive ? 'text-blue-100' : 'text-slate-400'
                  }`}
                >
                  {item.id === 'review' && activeRole === 'cr' && activeCr
                    ? `${activeCr.course} · Sec ${activeCr.section}`
                    : item.description}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-lg bg-navy-900 p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">
                {currentUserName}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-blue-300">
                {activeRole === 'admin'
                  ? 'Verified Admin'
                  : activeRole === 'cr' && activeCr
                    ? `CR · ${activeCr.course} · Sem ${activeCr.semester} · Sec ${activeCr.section}`
                    : 'Student Contributor'}
              </p>
              <p className="mt-0.5 truncate text-xs text-slate-300 tabular-nums">
                {studentProfile.course} · Sem {studentProfile.semester} · Sec{' '}
                {studentProfile.section}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                openProfileModal();
                onCloseMobile();
              }}
              aria-label="Edit student profile"
              title="Edit course, semester, and section"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-white/10 text-slate-200 transition-colors hover:bg-blue-600 hover:text-white"
            >
              <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              openProfileModal();
              onCloseMobile();
            }}
            className="mt-2.5 w-full rounded-md border border-white/15 bg-navy-950/70 px-2.5 py-1.5 text-center text-xs font-medium text-blue-200 transition-colors hover:bg-white/10 hover:text-white"
          >
            {studentProfile.isConfigured
              ? 'Edit Profile & Section'
              : 'Complete Student Profile'}
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              void logout();
            }}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-white/10 bg-navy-950 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-red-400/40 hover:bg-red-950/30 hover:text-red-200"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {renderSidebarContent('desktop')}
      </aside>

      <AnimatePresence>
        {isMobileOpen && (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-navy-950/60 backdrop-blur-[2px]"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: -288 }}
              animate={{ x: 0 }}
              exit={{ x: -288 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-72 max-w-[85vw] shadow-2xl"
            >
              {renderSidebarContent('mobile')}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

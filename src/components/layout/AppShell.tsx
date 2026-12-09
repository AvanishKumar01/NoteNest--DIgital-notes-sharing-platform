import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { useNotes } from '../../context/NotesContext';
import type { NavigationSection } from '../../types/note';
import { StudentProfileModal } from '../common/StudentProfileModal';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';

interface AppShellProps {
  activeSection: NavigationSection;
  onNavigate: (section: NavigationSection) => void;
  children: ReactNode;
}

export function AppShell({
  activeSection,
  onNavigate,
  children,
}: AppShellProps) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { toast, dismissToast } = useNotes();

  useEffect(() => {
    if (!isMobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileOpen]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onNavigate={onNavigate}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <TopHeader
          activeSection={activeSection}
          onOpenMobileMenu={() => setIsMobileOpen(true)}
          onNavigateUpload={() => onNavigate('upload')}
        />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <p>
              NoteNest · GLA University Academic Workspace
            </p>
            <p>Peer-reviewed notes by students and Class Representatives</p>
          </div>
        </footer>
      </div>

      <StudentProfileModal />

      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-40 flex w-full max-w-sm justify-end sm:right-6 sm:bottom-6"
      >
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              role="status"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className={`pointer-events-auto flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
                toast.tone === 'success'
                  ? 'border-emerald-200 bg-white text-emerald-950'
                  : toast.tone === 'warning'
                    ? 'border-amber-200 bg-white text-amber-950'
                    : 'border-blue-200 bg-white text-navy-950'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {toast.tone === 'success' ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                ) : toast.tone === 'warning' ? (
                  <AlertTriangle
                    className="h-4 w-4 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                ) : (
                  <Info
                    className="h-4 w-4 shrink-0 text-blue-600"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">{toast.text}</span>
              </div>
              <button
                type="button"
                onClick={dismissToast}
                aria-label="Dismiss notification"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

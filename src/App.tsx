/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GraduationCap, Loader2 } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import { NotesProvider, useNotes } from './context/NotesContext';
import { AuthPortalView } from './pages/AuthPortalView';
import { BrowseNotesView } from './pages/BrowseNotesView';
import { MyLibraryView } from './pages/MyLibraryView';
import { NoteDetailsView } from './pages/NoteDetailsView';
import { ReviewDashboardView } from './pages/ReviewDashboardView';
import { UploadNotesView } from './pages/UploadNotesView';
import type { NavigationSection } from './types/note';

function getInitialNoteIdFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('note');
  } catch {
    return null;
  }
}

function getInitialViewFromUrl(): NavigationSection {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('note')) return 'details';
    const view = params.get('view');
    if (
      view === 'browse' ||
      view === 'upload' ||
      view === 'library' ||
      view === 'review'
    ) {
      return view;
    }
    return 'browse';
  } catch {
    return 'browse';
  }
}

function WorkspaceRouter() {
  const {
    authReady,
    firebaseUser,
    needsEmailVerification,
    authPortalMode,
    activeRole,
    notes,
    showToast,
  } = useNotes();

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(() =>
    getInitialNoteIdFromUrl(),
  );
  const [activeSection, setActiveSection] = useState<NavigationSection>(() =>
    getInitialViewFromUrl(),
  );
  const [returnSection, setReturnSection] =
    useState<Exclude<NavigationSection, 'details'>>('browse');

  // Reset section cleanly when signed out so next login routes accurately
  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser || needsEmailVerification) {
      setSelectedNoteId(getInitialNoteIdFromUrl());
      setActiveSection(getInitialViewFromUrl());
    }
  }, [authReady, firebaseUser, needsEmailVerification]);

  // If Reviewer/Admin signed in through Reviewer Sign-In page, land directly on Review Dashboard
  useEffect(() => {
    if (!authReady || !firebaseUser || needsEmailVerification) return;
    if (
      authPortalMode === 'reviewer' &&
      (activeRole === 'cr' || activeRole === 'admin') &&
      !selectedNoteId
    ) {
      setActiveSection('review');
    }
  }, [
    authReady,
    firebaseUser,
    needsEmailVerification,
    authPortalMode,
    activeRole,
    selectedNoteId,
  ]);

  // Strict route guard: normal students can NEVER open the review dashboard
  useEffect(() => {
    if (!authReady || !firebaseUser || needsEmailVerification) return;
    if (activeSection === 'review' && activeRole === 'student') {
      setActiveSection('browse');
      showToast(
        'Access denied: Only authorized Class Representatives and Admins can access the Review Dashboard.',
        'warning',
      );
    }
  }, [
    authReady,
    firebaseUser,
    needsEmailVerification,
    activeSection,
    activeRole,
    showToast,
  ]);

  useEffect(() => {
    if (!authReady || !firebaseUser || needsEmailVerification) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('portal');
      if (activeSection === 'details' && selectedNoteId) {
        url.searchParams.set('note', selectedNoteId);
        url.searchParams.delete('view');
      } else {
        url.searchParams.delete('note');
        if (activeSection !== 'browse') {
          url.searchParams.set('view', activeSection);
        } else {
          url.searchParams.delete('view');
        }
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history API restrictions
    }
  }, [
    authReady,
    firebaseUser,
    needsEmailVerification,
    activeSection,
    selectedNoteId,
  ]);

  useEffect(() => {
    if (
      activeSection === 'details' &&
      selectedNoteId &&
      notes.length > 0 &&
      !notes.some((n) => n.id === selectedNoteId)
    ) {
      setSelectedNoteId(null);
      setActiveSection('browse');
    }
  }, [activeSection, selectedNoteId, notes]);

  if (!authReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-950 text-white">
          <GraduationCap className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="mt-4 flex items-center gap-2 text-sm font-medium text-navy-950">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
          <span>Connecting to NoteNest Firebase workspace...</span>
        </div>
      </div>
    );
  }

  if (!firebaseUser || needsEmailVerification) {
    return <AuthPortalView />;
  }

  const navigateTo = (section: NavigationSection) => {
    if (section === 'review' && activeRole === 'student') {
      showToast(
        'Access denied: Only authorized Class Representatives and Admins can open the Review Dashboard.',
        'warning',
      );
      return;
    }
    if (section !== 'details') {
      setSelectedNoteId(null);
      setReturnSection(section);
    }
    setActiveSection(section);
  };

  const openNoteDetails = (
    noteId: string,
    from: Exclude<NavigationSection, 'details'>,
  ) => {
    setSelectedNoteId(noteId);
    setReturnSection(from);
    setActiveSection('details');
  };

  return (
    <AppShell activeSection={activeSection} onNavigate={navigateTo}>
      <AnimatePresence mode="wait">
        <motion.div
          key={
            activeSection === 'details'
              ? `details-${selectedNoteId}`
              : activeSection
          }
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        >
          {activeSection === 'browse' && (
            <BrowseNotesView
              onNavigateUpload={() => navigateTo('upload')}
              onSelectNote={(id) => openNoteDetails(id, 'browse')}
            />
          )}
          {activeSection === 'upload' && (
            <UploadNotesView
              onBackToBrowse={() => navigateTo('browse')}
              onSubmitted={() => navigateTo('library')}
            />
          )}
          {activeSection === 'library' && (
            <MyLibraryView
              onNavigateBrowse={() => navigateTo('browse')}
              onNavigateUpload={() => navigateTo('upload')}
              onSelectNote={(id) => openNoteDetails(id, 'library')}
            />
          )}
          {activeSection === 'review' && activeRole !== 'student' && (
            <ReviewDashboardView
              onNavigateBrowse={() => navigateTo('browse')}
              onSelectNote={(id) => openNoteDetails(id, 'review')}
            />
          )}
          {activeSection === 'details' && selectedNoteId && (
            <NoteDetailsView
              noteId={selectedNoteId}
              onBack={() => navigateTo(returnSection)}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <NotesProvider>
          <WorkspaceRouter />
        </NotesProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

import { Menu, Upload } from 'lucide-react';
import type { NavigationSection } from '../../types/note';

interface TopHeaderProps {
  activeSection: NavigationSection;
  onOpenMobileMenu: () => void;
  onNavigateUpload: () => void;
}

const SECTION_TITLES: Record<
  NavigationSection,
  { parent: string; title: string }
> = {
  browse: { parent: 'NoteNest', title: 'Browse Notes' },
  upload: { parent: 'NoteNest', title: 'Upload Notes' },
  library: { parent: 'NoteNest', title: 'My Library' },
  review: { parent: 'NoteNest', title: 'CR & Admin Dashboard' },
  admin: { parent: 'NoteNest', title: 'Admin Controls' },
  details: { parent: 'NoteNest', title: 'Note Details' },
};

export function TopHeader({
  activeSection,
  onOpenMobileMenu,
  onNavigateUpload,
}: TopHeaderProps) {
  const meta = SECTION_TITLES[activeSection];

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-50 lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-2 text-sm"
        >
          <span className="hidden text-slate-500 sm:inline whitespace-nowrap">
            {meta.parent}
          </span>
          <span
            className="hidden text-slate-300 sm:inline"
            aria-hidden="true"
          >
            /
          </span>
          <h1 className="truncate font-display text-base font-semibold text-navy-950 sm:text-lg">
            {meta.title}
          </h1>
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {activeSection !== 'upload' && (
          <button
            type="button"
            onClick={onNavigateUpload}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Upload Notes</span>
          </button>
        )}
      </div>
    </header>
  );
}

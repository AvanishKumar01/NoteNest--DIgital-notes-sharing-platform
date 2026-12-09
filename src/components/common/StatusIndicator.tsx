import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { NoteStatus } from '../../types/note';

interface StatusIndicatorProps {
  status: NoteStatus;
}

const STATUS_CONFIG: Record<
  NoteStatus,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  approved: {
    label: 'Approved',
    className: 'text-emerald-700',
    icon: CheckCircle2,
  },
  pending: {
    label: 'Pending Review',
    className: 'text-amber-700',
    icon: Clock,
  },
  rejected: {
    label: 'Rejected',
    className: 'text-red-700',
    icon: XCircle,
  },
};

export function StatusIndicator({ status }: StatusIndicatorProps) {
  const cfg = STATUS_CONFIG[status];
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${cfg.className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

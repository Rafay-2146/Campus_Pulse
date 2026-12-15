import { AlertTriangle, CheckCircle2, Clock, CircleDot } from 'lucide-react';

interface StatusTextProps {
  status: string;
}

export function StatusText({ status }: StatusTextProps) {
  switch (status) {
    case 'Resolved':
    case 'Completed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'In Progress':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'Under Review':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 whitespace-nowrap">
          <CircleDot className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
  }
}

export function PriorityText({ score }: { score: number }) {
  const color =
    score >= 80
      ? 'text-rose-700'
      : score >= 65
        ? 'text-amber-700'
        : score >= 40
          ? 'text-slate-800'
          : 'text-slate-600';

  const band =
    score >= 80
      ? 'Critical'
      : score >= 65
        ? 'High'
        : score >= 40
          ? 'Moderate'
          : 'Low';

  return (
    <span className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${color}`}>
      {score}/100 · {band}
    </span>
  );
}

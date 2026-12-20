import { useTranslation } from 'react-i18next';

const SEVERITY_MAP = {
  CRITICAL: 'bg-red-50 text-red-700 border-red-200',
  HIGH: 'bg-amber-50 text-amber-700 border-amber-200',
  MEDIUM: 'bg-sky-50 text-sky-700 border-sky-200',
  LOW: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const STATUS_MAP = {
  SUBMITTED: 'bg-slate-100 text-slate-700 border-slate-200',
  AI_ANALYSED: 'bg-sky-50 text-sky-700 border-sky-200',
  ASSIGNED: 'bg-blue-50 text-blue-700 border-blue-200',
  IN_PROGRESS: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  EVIDENCE_SUBMITTED: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  MANUAL_REVIEW: 'bg-amber-50 text-amber-800 border-amber-200',
  PENDING_CITIZEN_VERIFICATION: 'bg-teal-50 text-teal-800 border-teal-200',
  CITIZEN_VERIFIED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  DISPUTED: 'bg-red-50 text-red-700 border-red-200',
  ESCALATED: 'bg-red-100 text-red-800 border-red-300',
  REOPENED: 'bg-orange-100 text-orange-800 border-orange-300',
  REJECTED: 'bg-rose-100 text-rose-800 border-rose-300',
};

export function SeverityBadge({ severity }) {
  const cls = SEVERITY_MAP[severity] || SEVERITY_MAP.MEDIUM;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {severity}
    </span>
  );
}

export function StatusBadge({ status }) {
  const { t } = useTranslation();
  const cls = STATUS_MAP[status] || STATUS_MAP.SUBMITTED;
  const label = t(`statuses.${status}`, { defaultValue: (status || '').replace(/_/g, ' ') });
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${cls}`}>
      {label}
    </span>
  );
}

export function DemoBadge({ label = 'DEMO DATA' }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-[#10243A] text-[#12B8A6] border border-[#12B8A6]/40">
      {label}
    </span>
  );
}

const STYLES = {
  pass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  passed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  fail: 'bg-red-50 text-red-700 border-red-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
  regressed: 'bg-red-50 text-red-700 border-red-200',
  error: 'bg-amber-50 text-amber-800 border-amber-200',
  running: 'bg-blue-50 text-blue-700 border-blue-200',
  queued: 'bg-slate-100 text-slate-700 border-slate-200',
  fixed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  locked: 'bg-slate-100 text-slate-700 border-slate-300',
  editable: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  functional: 'bg-sky-50 text-sky-700 border-sky-200',
  format: 'bg-violet-50 text-violet-700 border-violet-200',
  security: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function StatusBadge({ status, label }) {
  const key = String(status || '').toLowerCase();
  const cls = STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${cls}`}
    >
      {label || status}
    </span>
  );
}

export default function PassRateBar({ passRate = 0, passed, total, showLabel = true }) {
  const pct = Math.round(Math.max(0, Math.min(1, Number(passRate) || 0)) * 100);
  const barColor =
    pct >= 85 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500';

  return (
    <div className="flex items-center gap-3">
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showLabel && (
        <span className="w-24 shrink-0 text-right text-xs font-medium text-slate-700">
          {pct}%
          {typeof passed === 'number' && typeof total === 'number' ? ` (${passed}/${total})` : ''}
        </span>
      )}
    </div>
  );
}

import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import StatusBadge from './StatusBadge';

export default function ResultRow({ result }) {
  const [expanded, setExpanded] = useState(false);
  const snap = result.testSnapshot || {};

  return (
    <div className="border-b border-slate-200 last:border-b-0">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-slate-50"
      >
        <div className="flex min-w-0 items-center gap-3">
          {expanded ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-medium text-slate-900">
                {snap.name || 'Test Case'}
              </span>
              {snap.category && <StatusBadge status={snap.category} />}
              {snap.check?.type && (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-600">
                  {snap.check.type}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-500">{result.reason}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="text-xs text-slate-500">{result.latencyMs ?? 0} ms</span>
          <StatusBadge status={result.status} />
        </div>
      </button>

      {expanded && (
        <div className="space-y-3 bg-slate-50 px-11 py-4 text-xs">
          <div>
            <div className="mb-1 font-semibold uppercase tracking-wide text-slate-500">
              Test Input
            </div>
            <pre className="whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-white p-3 font-mono text-slate-800">
              {snap.input || ''}
            </pre>
          </div>

          <div>
            <div className="mb-1 font-semibold uppercase tracking-wide text-slate-500">
              Model Output (Plain Text)
            </div>
            <pre className="whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-white p-3 font-mono text-slate-800">
              {result.output ? result.output : '(empty output)'}
            </pre>
          </div>

          <div className="flex flex-wrap gap-4 text-slate-600">
            <span>
              <strong className="text-slate-800">Checker:</strong> {snap.check?.type}
              {snap.check?.value ? ` (${snap.check.value})` : ''}
            </span>
            <span>
              <strong className="text-slate-800">Reason:</strong> {result.reason || '—'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

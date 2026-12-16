import { useState } from 'react';
import StatusBadge from './StatusBadge';

export default function DiffTable({ title, items = [], tone = 'neutral', emptyText }) {
  const [expandedId, setExpandedId] = useState(null);

  const headerTone =
    tone === 'danger'
      ? 'border-red-200 bg-red-50 text-red-900'
      : tone === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
      : 'border-slate-200 bg-slate-50 text-slate-900';

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className={`flex items-center justify-between border-b px-4 py-3 ${headerTone}`}>
        <h3 className="text-sm font-semibold">{title}</h3>
        <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold">
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-slate-500">{emptyText || 'None'}</p>
      ) : (
        <div className="divide-y divide-slate-200">
          {items.map((item) => {
            const isOpen = expandedId === item.testCaseId;
            return (
              <div key={item.testCaseId}>
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : item.testCaseId)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-slate-900">{item.name}</span>
                      {item.category && <StatusBadge status={item.category} />}
                    </div>
                    {item.candidateReason && (
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        Candidate: {item.candidateReason}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-xs">
                    {item.baseStatus && <StatusBadge status={item.baseStatus} />}
                    {item.baseStatus && item.candidateStatus && (
                      <span className="text-slate-400">→</span>
                    )}
                    {item.candidateStatus && <StatusBadge status={item.candidateStatus} />}
                  </div>
                </button>
                {isOpen && (item.baseOutput !== undefined || item.candidateOutput !== undefined) && (
                  <div className="grid gap-3 bg-slate-50 px-4 py-3 text-xs sm:grid-cols-2">
                    <div>
                      <div className="mb-1 font-semibold text-slate-600">Base Output</div>
                      <pre className="whitespace-pre-wrap break-words rounded border border-slate-200 bg-white p-2.5 font-mono text-slate-800">
                        {item.baseOutput || '(empty)'}
                      </pre>
                    </div>
                    <div>
                      <div className="mb-1 font-semibold text-slate-600">Candidate Output</div>
                      <pre className="whitespace-pre-wrap break-words rounded border border-slate-200 bg-white p-2.5 font-mono text-slate-800">
                        {item.candidateOutput || '(empty)'}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

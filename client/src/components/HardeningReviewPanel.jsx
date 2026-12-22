import { useState } from 'react';
import { ShieldPlus, Check, X, AlertTriangle, Sparkles } from 'lucide-react';

const MAX_PROMPT_LENGTH = 8000;

export default function HardeningReviewPanel({
  suggestion,
  onAccept,
  onReject,
  isAccepting,
}) {
  const [draftPrompt, setDraftPrompt] = useState(suggestion.suggestedPrompt || '');
  const remaining = MAX_PROMPT_LENGTH - draftPrompt.length;
  const hasWeaknesses = Array.isArray(suggestion.weaknesses) && suggestion.weaknesses.length > 0;

  return (
    <div className="rounded-xl border-2 border-indigo-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <ShieldPlus className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Security &amp; Reliability Review (from v{suggestion.baseVersionNumber})
            </h2>
            <p className="text-xs text-slate-600">
              {hasWeaknesses
                ? `Found ${suggestion.failedCount} failing test(s) across ${suggestion.weaknesses.length} area(s). Review the stronger prompt below and accept or reject.`
                : 'All tests in this run passed! No missing hardening rules detected.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onReject}
          disabled={isAccepting}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close review panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {hasWeaknesses && (
        <div className="mt-4 space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Where Prompt v{suggestion.baseVersionNumber} Underperformed
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {suggestion.weaknesses.map((w) => (
              <div
                key={w.area}
                className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    {w.title}
                  </span>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-white px-2 py-0.5 font-semibold text-amber-800">
                    {w.failedCount} failed
                  </span>
                </div>
                <p className="mt-1 text-amber-800">{w.recommendation}</p>
                <p className="mt-1.5 truncate text-[11px] text-amber-700">
                  Tests: {w.failedTests.join(', ')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {suggestion.changesSummary && suggestion.changesSummary.length > 0 && (
        <div className="mt-4 rounded-lg border border-indigo-100 bg-indigo-50/60 px-3.5 py-2.5 text-xs text-indigo-900">
          <div className="mb-1 flex items-center gap-1.5 font-semibold">
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            Proposed Improvements
          </div>
          <ul className="list-disc space-y-0.5 pl-4 text-indigo-800">
            {suggestion.changesSummary.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Side-by-side prompt comparison */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div>
          <div className="mb-1.5 text-xs font-semibold text-slate-600">
            Current Prompt (v{suggestion.baseVersionNumber})
          </div>
          <pre className="h-64 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-700">
            {suggestion.originalPrompt}
          </pre>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="hardened-prompt-draft"
              className="text-xs font-semibold text-slate-900"
            >
              Suggested Stronger Prompt (editable before accepting)
            </label>
            <span
              className={`text-xs ${
                remaining < 0 ? 'font-semibold text-red-600' : 'text-slate-500'
              }`}
            >
              {draftPrompt.length} / {MAX_PROMPT_LENGTH} chars
            </span>
          </div>
          <textarea
            id="hardened-prompt-draft"
            value={draftPrompt}
            onChange={(e) => setDraftPrompt(e.target.value)}
            disabled={isAccepting}
            maxLength={MAX_PROMPT_LENGTH}
            className="h-64 w-full rounded-lg border border-indigo-300 bg-white p-3 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
        <button
          type="button"
          onClick={onReject}
          disabled={isAccepting}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <X className="h-4 w-4" />
          Reject Changes
        </button>

        {hasWeaknesses && (
          <button
            type="button"
            disabled={isAccepting || !draftPrompt.trim() || remaining < 0}
            onClick={() => onAccept(draftPrompt)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {isAccepting ? 'Saving New Version...' : 'Accept & Save as New Version'}
          </button>
        )}
      </div>
    </div>
  );
}

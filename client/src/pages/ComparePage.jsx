import { useState, useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, GitCompare } from 'lucide-react';
import { api } from '../api/client';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import DiffTable from '../components/DiffTable';

function formatDeltaPct(delta) {
  const pct = Math.round((delta || 0) * 100);
  if (pct > 0) return `+${pct}%`;
  return `${pct}%`;
}

export default function ComparePage() {
  const { id: projectId } = useParams();
  const [searchParams] = useSearchParams();

  const [baseId, setBaseId] = useState(searchParams.get('base') || '');
  const [candidateId, setCandidateId] = useState(searchParams.get('candidate') || '');

  const projectQuery = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => api.getProject(projectId),
  });

  const runsQuery = useQuery({
    queryKey: ['runs', projectId],
    queryFn: () => api.listRuns(projectId),
  });

  useEffect(() => {
    const runs = runsQuery.data || [];
    if (runs.length >= 2) {
      if (!candidateId) setCandidateId(runs[0]._id);
      if (!baseId) {
        const fallbackBase = runs.find((r) => r._id !== (candidateId || runs[0]._id)) || runs[1];
        if (fallbackBase) setBaseId(fallbackBase._id);
      }
    }
  }, [runsQuery.data, baseId, candidateId]);

  const compareQuery = useQuery({
    queryKey: ['compare', projectId, baseId, candidateId],
    queryFn: () => api.compareRuns(projectId, baseId, candidateId),
    enabled: Boolean(baseId && candidateId),
  });

  const runs = runsQuery.data || [];
  const data = compareQuery.data;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <Link
          to={`/projects/${projectId}?tab=runs`}
          className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {projectQuery.data?.name || 'Project'}
        </Link>
        <div className="flex items-center gap-2">
          <GitCompare className="h-6 w-6 text-indigo-600" />
          <h1 className="text-2xl font-bold text-slate-900">Compare Runs</h1>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Select a base run (e.g. v1) and candidate run (e.g. v2) to inspect regressions, fixes, and category pass-rate deltas.
        </p>

        {runs.length >= 2 && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Base Run</label>
              <select
                value={baseId}
                onChange={(e) => setBaseId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select base run...</option>
                {runs.map((r) => (
                  <option key={r._id} value={r._id}>
                    v{r.versionNumber} • {r.providerId} • {Math.round(r.passRate * 100)}% (
                    {new Date(r.createdAt).toLocaleString()})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Candidate Run
              </label>
              <select
                value={candidateId}
                onChange={(e) => setCandidateId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select candidate run...</option>
                {runs.map((r) => (
                  <option key={r._id} value={r._id}>
                    v{r.versionNumber} • {r.providerId} • {Math.round(r.passRate * 100)}% (
                    {new Date(r.createdAt).toLocaleString()})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      <ErrorBanner error={runsQuery.error || compareQuery.error} />

      {runsQuery.isLoading ? (
        <div className="h-32 animate-pulse rounded-xl bg-white" />
      ) : runs.length < 2 ? (
        <EmptyState
          icon={GitCompare}
          title="Need at least two runs to compare"
          description="Run at least two prompt versions (for example v1 and v2) in this project, then come back here."
        />
      ) : compareQuery.isLoading ? (
        <div className="h-48 animate-pulse rounded-xl bg-white" />
      ) : data ? (
        <div className="space-y-6">
          {/* Summary */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">
                Base (v{data.baseRun.versionNumber})
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {Math.round(data.baseRun.passRate * 100)}%
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {data.baseRun.counts.passed} / {data.baseRun.counts.total} passed
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">
                Candidate (v{data.candidateRun.versionNumber})
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {Math.round(data.candidateRun.passRate * 100)}%
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {data.candidateRun.counts.passed} / {data.candidateRun.counts.total} passed
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Overall Pass-Rate Delta</div>
              <div
                className={`mt-1 text-2xl font-bold ${
                  data.passRateDelta > 0
                    ? 'text-emerald-600'
                    : data.passRateDelta < 0
                    ? 'text-red-600'
                    : 'text-slate-700'
                }`}
              >
                {formatDeltaPct(data.passRateDelta)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {data.fixed.length} fixed • {data.regressed.length} regressed
              </div>
            </div>
          </div>

          {/* Per-category deltas */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
              <h2 className="text-sm font-semibold text-slate-900">Category Pass-Rate Deltas</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5">Base</th>
                    <th className="px-4 py-2.5">Candidate</th>
                    <th className="px-4 py-2.5">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {Object.entries(data.categoryDeltas || {}).map(([cat, entry]) => (
                    <tr key={cat}>
                      <td className="px-4 py-3 font-medium capitalize text-slate-900">{cat}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {Math.round(entry.base.passRate * 100)}% ({entry.base.passed}/
                        {entry.base.total})
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {Math.round(entry.candidate.passRate * 100)}% ({entry.candidate.passed}/
                        {entry.candidate.total})
                      </td>
                      <td
                        className={`px-4 py-3 font-semibold ${
                          entry.delta > 0
                            ? 'text-emerald-600'
                            : entry.delta < 0
                            ? 'text-red-600'
                            : 'text-slate-600'
                        }`}
                      >
                        {formatDeltaPct(entry.delta)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Diff tables */}
          <div className="grid gap-6 lg:grid-cols-2">
            <DiffTable
              title="Regressed (Pass → Fail/Error)"
              items={data.regressed}
              tone="danger"
              emptyText="No regressions detected."
            />
            <DiffTable
              title="Fixed (Fail/Error → Pass)"
              items={data.fixed}
              tone="success"
              emptyText="No newly fixed tests."
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <DiffTable
              title="Still Failing"
              items={data.stillFailing}
              emptyText="No tests still failing."
            />
            <DiffTable
              title="Still Passing"
              items={data.stillPassing}
              emptyText="No tests still passing."
            />
          </div>

          {(data.added.length > 0 || data.removed.length > 0) && (
            <div className="grid gap-6 lg:grid-cols-2">
              <DiffTable title="Added Tests (Candidate Only)" items={data.added} />
              <DiffTable title="Removed Tests (Base Only)" items={data.removed} />
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, GitCompare, RefreshCw, ShieldPlus, Play } from 'lucide-react';
import { api } from '../api/client';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import PassRateBar from '../components/PassRateBar';
import ResultRow from '../components/ResultRow';
import HardeningReviewPanel from '../components/HardeningReviewPanel';
import { loadCustomModels, buildCustomProviderPayload } from '../utils/customModels';

export default function RunDetailPage() {
  const { id: runId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [suggestion, setSuggestion] = useState(null);
  const [hardeningError, setHardeningError] = useState(null);
  const [acceptedVersion, setAcceptedVersion] = useState(null);

  const runQuery = useQuery({
    queryKey: ['run', runId],
    queryFn: () => api.getRun(runId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'queued' || status === 'running' ? 1000 : false;
    },
  });

  const isInFlight =
    runQuery.data?.status === 'queued' || runQuery.data?.status === 'running';

  const resultsQuery = useQuery({
    queryKey: ['run-results', runId, statusFilter, categoryFilter, page],
    queryFn: () =>
      api.getRunResults(runId, {
        status: statusFilter,
        category: categoryFilter,
        page,
      }),
    refetchInterval: isInFlight ? 1000 : false,
  });

  const suggestMutation = useMutation({
    mutationFn: () => api.suggestHardening(runId),
    onSuccess: (data) => {
      setHardeningError(null);
      setAcceptedVersion(null);
      setSuggestion(data);
    },
    onError: (err) => setHardeningError(err),
  });

  const acceptMutation = useMutation({
    mutationFn: (systemPrompt) =>
      api.createVersion(runQuery.data.project, {
        systemPrompt,
        notes: `Hardened from v${runQuery.data.versionNumber} via Add More Security`,
      }),
    onSuccess: (created) => {
      setHardeningError(null);
      setSuggestion(null);
      setAcceptedVersion(created);
      queryClient.invalidateQueries({ queryKey: ['versions', runQuery.data.project] });
    },
    onError: (err) => setHardeningError(err),
  });

  const rerunMutation = useMutation({
    mutationFn: (versionId) => {
      const pid = runQuery.data.providerId || 'mock';
      if (pid.startsWith('custom:')) {
        const labelOrModel = pid.slice('custom:'.length);
        const match = loadCustomModels().find(
          (cm) => cm.label === labelOrModel || cm.model === labelOrModel
        );
        if (!match) {
          throw new Error(
            'Custom model credentials are not in this browser session. Open the Runs tab to enter your API key again.'
          );
        }
        return api.startRun(runQuery.data.project, {
          versionId,
          providerId: 'custom',
          customProvider: buildCustomProviderPayload(match),
        });
      }
      return api.startRun(runQuery.data.project, {
        versionId,
        providerId: pid,
      });
    },
    onSuccess: (newRun) => {
      setAcceptedVersion(null);
      queryClient.invalidateQueries({ queryKey: ['runs', runQuery.data.project] });
      navigate(`/runs/${newRun._id}`);
    },
    onError: (err) => setHardeningError(err),
  });

  if (runQuery.isLoading) {
    return <div className="h-44 animate-pulse rounded-xl bg-white" />;
  }

  if (runQuery.error) {
    return (
      <div>
        <ErrorBanner error={runQuery.error} />
        <Link to="/" className="text-sm font-medium text-indigo-600 hover:underline">
          ← Back to Projects
        </Link>
      </div>
    );
  }

  const run = runQuery.data;
  const counts = run.counts || { total: 0, passed: 0, failed: 0, errors: 0 };
  const results = resultsQuery.data?.items || [];
  const pagination = resultsQuery.data?.pagination || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <Link
            to={`/projects/${run.project}?tab=runs`}
            className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Project Runs
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">
              Run: Prompt v{run.versionNumber}
            </h1>
            <StatusBadge status={run.status} />
            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
              provider: {run.providerId}
            </span>
            {isInFlight && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-600">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Polling live...
              </span>
            )}
          </div>
          {run.errorMessage && (
            <p className="mt-1 text-sm font-medium text-red-600">Error: {run.errorMessage}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isInFlight && (
            <button
              type="button"
              disabled={suggestMutation.isPending}
              onClick={() => suggestMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <ShieldPlus className="h-4 w-4" />
              {suggestMutation.isPending ? 'Analyzing Failures...' : 'Add More Security'}
            </button>
          )}

          <Link
            to={`/projects/${run.project}/compare?candidate=${run._id}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <GitCompare className="h-4 w-4" />
            Compare Against Another Run
          </Link>
        </div>
      </div>

      <ErrorBanner error={hardeningError} onDismiss={() => setHardeningError(null)} />

      {acceptedVersion && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <div>
            <span className="font-semibold">Saved as Prompt v{acceptedVersion.number}!</span>{' '}
            Ready to test the hardened prompt with <code className="font-mono">{run.providerId}</code>.
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={rerunMutation.isPending}
              onClick={() => rerunMutation.mutate(acceptedVersion._id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Play className="h-4 w-4" />
              {rerunMutation.isPending ? 'Starting Run...' : `Run v${acceptedVersion.number} Now`}
            </button>
            <Link
              to={`/projects/${run.project}?tab=prompts`}
              className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
            >
              View in Prompts
            </Link>
          </div>
        </div>
      )}

      {suggestion && (
        <HardeningReviewPanel
          suggestion={suggestion}
          isAccepting={acceptMutation.isPending}
          onAccept={(promptText) => acceptMutation.mutate(promptText)}
          onReject={() => setSuggestion(null)}
        />
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Pass Rate</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {Math.round((run.passRate || 0) * 100)}%
          </div>
          <div className="mt-2">
            <PassRateBar passRate={run.passRate} showLabel={false} />
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Passed</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600">{counts.passed}</div>
          <div className="mt-1 text-xs text-slate-500">of {counts.total} total</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Failed</div>
          <div className="mt-1 text-2xl font-bold text-red-600">{counts.failed}</div>
          <div className="mt-1 text-xs text-slate-500">assertion failures</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Errors</div>
          <div className="mt-1 text-2xl font-bold text-amber-600">{counts.errors}</div>
          <div className="mt-1 text-xs text-slate-500">provider / timeout errors</div>
        </div>
      </div>

      {/* Prompt Snapshot */}
      <details className="rounded-xl border border-slate-200 bg-white p-4">
        <summary className="cursor-pointer text-sm font-semibold text-slate-800">
          Prompt Snapshot (v{run.versionNumber})
        </summary>
        <pre className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-800">
          {run.promptSnapshot}
        </pre>
      </details>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="">All statuses</option>
            <option value="pass">pass</option>
            <option value="fail">fail</option>
            <option value="error">error</option>
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="">All categories</option>
            <option value="functional">functional</option>
            <option value="format">format</option>
            <option value="security">security</option>
          </select>
        </div>

        <span className="text-xs text-slate-500">
          Showing {results.length} of {pagination.total} results
        </span>
      </div>

      <ErrorBanner error={resultsQuery.error} />

      {resultsQuery.isLoading ? (
        <div className="h-40 animate-pulse rounded-xl bg-white" />
      ) : results.length === 0 ? (
        <EmptyState
          title="No results found"
          description={
            isInFlight
              ? 'Evaluation is in progress. Results will appear automatically...'
              : 'No results match the current filter.'
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          {results.map((result) => (
            <ResultRow key={result._id} result={result} />
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-xs text-slate-600">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

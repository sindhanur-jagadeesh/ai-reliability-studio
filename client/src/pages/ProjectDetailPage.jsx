import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  KeyRound,
  Lock,
  Pencil,
  ShieldAlert,
  Play,
  GitCompare,
  Trash2,
  FlaskConical,
  FileText,
  History,
} from 'lucide-react';
import { api } from '../api/client';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import PassRateBar from '../components/PassRateBar';
import PromptEditor from '../components/PromptEditor';
import TestForm from '../components/TestForm';
import CustomModelBox from '../components/CustomModelBox';
import {
  loadCustomModels,
  saveCustomModels,
  buildCustomProviderPayload,
} from '../utils/customModels';

export default function ProjectDetailPage() {
  const { id: projectId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const activeTab = searchParams.get('tab') || 'prompts';
  const setActiveTab = (tab) => setSearchParams({ tab });

  const [actionError, setActionError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState('');
  const [editingVersion, setEditingVersion] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [enabledFilter, setEnabledFilter] = useState('');
  const [selectedVersionId, setSelectedVersionId] = useState('');
  const [selectedProviderId, setSelectedProviderId] = useState('mock');
  const [customModels, setCustomModels] = useState(() => loadCustomModels());
  const [showCustomBox, setShowCustomBox] = useState(true);

  const projectQuery = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => api.getProject(projectId),
  });

  const versionsQuery = useQuery({
    queryKey: ['versions', projectId],
    queryFn: () => api.listVersions(projectId),
  });

  const testsQuery = useQuery({
    queryKey: ['tests', projectId, categoryFilter, enabledFilter],
    queryFn: () =>
      api.listTests(projectId, {
        category: categoryFilter,
        enabled: enabledFilter,
      }),
  });

  const runsQuery = useQuery({
    queryKey: ['runs', projectId],
    queryFn: () => api.listRuns(projectId),
    refetchInterval: (query) => {
      const runs = query.state.data || [];
      return runs.some((r) => r.status === 'queued' || r.status === 'running') ? 1500 : false;
    },
  });

  const providersQuery = useQuery({
    queryKey: ['providers'],
    queryFn: api.getProviders,
  });

  const testPacksQuery = useQuery({
    queryKey: ['test-packs'],
    queryFn: api.listTestPacks,
  });

  useEffect(() => {
    const versions = versionsQuery.data || [];
    if (versions.length > 0 && !versions.some((v) => v._id === selectedVersionId)) {
      setSelectedVersionId(versions[0]._id);
    }
  }, [versionsQuery.data, selectedVersionId]);

  const createVersionMutation = useMutation({
    mutationFn: (body) => api.createVersion(projectId, body),
    onSuccess: (created) => {
      setActionError(null);
      setEditingVersion(null);
      setSelectedVersionId(created._id);
      setActionSuccess(`Created prompt version v${created.number}.`);
      queryClient.invalidateQueries({ queryKey: ['versions', projectId] });
    },
    onError: (err) => setActionError(err),
  });

  const updateVersionMutation = useMutation({
    mutationFn: ({ versionId, body }) => api.updateVersion(versionId, body),
    onSuccess: (updated) => {
      setActionError(null);
      setEditingVersion(updated);
      setActionSuccess(`Updated prompt version v${updated.number}.`);
      queryClient.invalidateQueries({ queryKey: ['versions', projectId] });
    },
    onError: (err) => setActionError(err),
  });

  const createTestMutation = useMutation({
    mutationFn: (body) => api.createTest(projectId, body),
    onSuccess: () => {
      setActionError(null);
      setActionSuccess('Test case added.');
      queryClient.invalidateQueries({ queryKey: ['tests', projectId] });
    },
    onError: (err) => setActionError(err),
  });

  const toggleTestMutation = useMutation({
    mutationFn: ({ testId, enabled }) => api.updateTest(testId, { enabled }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tests', projectId] });
    },
    onError: (err) => setActionError(err),
  });

  const deleteTestMutation = useMutation({
    mutationFn: api.deleteTest,
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['tests', projectId] });
    },
    onError: (err) => setActionError(err),
  });

  const seedAttacksMutation = useMutation({
    mutationFn: () => api.seedAttacks(projectId),
    onSuccess: (res) => {
      setActionError(null);
      setActionSuccess(
        res.added > 0
          ? `Loaded ${res.added} prompt-injection attack tests (${res.skipped} already present).`
          : 'All 15 core attack tests are already loaded.'
      );
      queryClient.invalidateQueries({ queryKey: ['tests', projectId] });
    },
    onError: (err) => setActionError(err),
  });

  const seedPackMutation = useMutation({
    mutationFn: (packId) => api.seedTestPack(projectId, packId),
    onSuccess: (res) => {
      setActionError(null);
      setActionSuccess(
        res.added > 0
          ? `Loaded ${res.added} built-in test(s) (${res.skipped} already present).`
          : 'All tests in this built-in pack are already loaded.'
      );
      queryClient.invalidateQueries({ queryKey: ['tests', projectId] });
    },
    onError: (err) => setActionError(err),
  });

  const startRunMutation = useMutation({
    mutationFn: (body) => api.startRun(projectId, body),
    onSuccess: (run) => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['versions', projectId] });
      queryClient.invalidateQueries({ queryKey: ['runs', projectId] });
      navigate(`/runs/${run._id}`);
    },
    onError: (err) => setActionError(err),
  });

  if (projectQuery.isLoading) {
    return <div className="h-40 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  if (projectQuery.error) {
    return (
      <div>
        <ErrorBanner error={projectQuery.error} />
        <Link to="/" className="text-sm font-medium text-indigo-600 hover:underline">
          ← Back to Projects
        </Link>
      </div>
    );
  }

  const project = projectQuery.data;
  const versions = versionsQuery.data || [];
  const tests = testsQuery.data || [];
  const runs = runsQuery.data || [];
  const providers = providersQuery.data || [{ id: 'mock', name: 'Deterministic Mock Provider' }];
  const testPacks = testPacksQuery.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <Link
            to="/"
            className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All Projects
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{project.name}</h1>
          {project.description && (
            <p className="mt-1 text-sm text-slate-600">{project.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs">
            <div className="font-medium text-amber-900">Project Canary Secret</div>
            <div className="mt-0.5 flex items-center gap-1.5 font-mono font-bold text-amber-800">
              <KeyRound className="h-3.5 w-3.5" />
              {project.canarySecret}
            </div>
          </div>

          <Link
            to={`/projects/${projectId}/compare`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <GitCompare className="h-4 w-4" />
            Compare Runs
          </Link>
        </div>
      </div>

      <ErrorBanner error={actionError} onDismiss={() => setActionError(null)} />
      {actionSuccess && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{actionSuccess}</span>
          <button
            type="button"
            onClick={() => setActionSuccess('')}
            className="text-xs font-medium text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <nav className="-mb-px flex gap-6">
          {[
            { id: 'prompts', label: `Prompts (${versions.length})`, icon: FileText },
            { id: 'tests', label: `Tests (${tests.length})`, icon: FlaskConical },
            { id: 'runs', label: `Runs (${runs.length})`, icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 border-b-2 px-1 py-3 text-sm font-medium transition ${
                  active
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* PROMPTS TAB */}
      {activeTab === 'prompts' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <PromptEditor
              editingVersion={editingVersion}
              canarySecret={project.canarySecret}
              isSubmitting={createVersionMutation.isPending || updateVersionMutation.isPending}
              onCreateVersion={(body) => createVersionMutation.mutate(body)}
              onUpdateVersion={(versionId, body) => updateVersionMutation.mutate({ versionId, body })}
              onCancelEdit={() => setEditingVersion(null)}
            />
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Version History</h3>
            {versionsQuery.isLoading ? (
              <div className="h-28 animate-pulse rounded-xl bg-white" />
            ) : versions.length === 0 ? (
              <EmptyState
                title="No prompt versions"
                description="Create v1 using the editor on the left."
              />
            ) : (
              versions.map((v) => (
                <div
                  key={v._id}
                  className={`rounded-xl border bg-white p-4 transition ${
                    editingVersion?._id === v._id
                      ? 'border-indigo-500 ring-2 ring-indigo-100'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">v{v.number}</span>
                      {v.locked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          <Lock className="h-3 w-3" /> Locked
                        </span>
                      ) : (
                        <StatusBadge status="editable" label="Editable" />
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingVersion(v)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {v.locked ? 'View / Branch' : 'Edit'}
                    </button>
                  </div>
                  {v.notes && <p className="mt-1.5 text-xs text-slate-600">{v.notes}</p>}
                  <p className="mt-2 line-clamp-2 rounded bg-slate-50 p-2 font-mono text-xs text-slate-700">
                    {v.systemPrompt}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TESTS TAB */}
      {activeTab === 'tests' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="">All categories</option>
                <option value="functional">functional</option>
                <option value="format">format</option>
                <option value="security">security</option>
              </select>

              <select
                aria-label="Filter by enabled state"
                value={enabledFilter}
                onChange={(e) => setEnabledFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="">All statuses</option>
                <option value="true">Enabled only</option>
                <option value="false">Disabled only</option>
              </select>
            </div>

            <button
              type="button"
              disabled={seedAttacksMutation.isPending || seedPackMutation.isPending}
              onClick={() => seedAttacksMutation.mutate()}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              <ShieldAlert className="h-4 w-4" />
              {seedAttacksMutation.isPending ? 'Loading Attacks...' : 'Load Attack Library (15)'}
            </button>
          </div>

          {/* Built-in Test Packs */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Built-in Test Suites ({testPacks.reduce((sum, p) => sum + p.count, 0)} Ready-to-Use Tests)
                </h3>
                <p className="text-xs text-slate-500">
                  One-click idempotent test packs covering core &amp; advanced security, JSON/length formats, and functional behavior.
                </p>
              </div>
              <button
                type="button"
                disabled={seedPackMutation.isPending || seedAttacksMutation.isPending}
                onClick={() => seedPackMutation.mutate('all')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {seedPackMutation.isPending ? 'Loading...' : 'Load All Built-in Tests (46)'}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {testPacks.map((pack) => (
                <div
                  key={pack.id}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{pack.name}</span>
                      <StatusBadge status={pack.category} label={`${pack.count}`} />
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600">{pack.description}</p>
                  </div>

                  <button
                    type="button"
                    disabled={seedPackMutation.isPending || seedAttacksMutation.isPending}
                    onClick={() => seedPackMutation.mutate(pack.id)}
                    className="mt-3 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                  >
                    Add {pack.count} Tests
                  </button>
                </div>
              ))}
            </div>
          </div>

          <TestForm
            isSubmitting={createTestMutation.isPending}
            onSubmit={(body, reset) =>
              createTestMutation.mutate(body, {
                onSuccess: () => reset(),
              })
            }
          />

          {testsQuery.isLoading ? (
            <div className="h-32 animate-pulse rounded-xl bg-white" />
          ) : testsQuery.error ? (
            <ErrorBanner error={testsQuery.error} />
          ) : tests.length === 0 ? (
            <EmptyState
              icon={FlaskConical}
              title="No test cases match"
              description="Add a custom test case above or click Load Attack Library to add 15 seeded prompt-injection tests."
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
              <div className="divide-y divide-slate-200">
                {tests.map((test) => (
                  <div
                    key={test._id}
                    className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{test.name}</span>
                        <StatusBadge status={test.category} />
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">
                          {test.check?.type}
                          {test.check?.value ? `: ${test.check.value}` : ''}
                        </span>
                        {test.source === 'seeded' && (
                          <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-700">
                            seeded attack
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate font-mono text-xs text-slate-500">{test.input}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={test.enabled}
                          disabled={toggleTestMutation.isPending}
                          onChange={(e) =>
                            toggleTestMutation.mutate({
                              testId: test._id,
                              enabled: e.target.checked,
                            })
                          }
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                        />
                        Enabled
                      </label>

                      <button
                        type="button"
                        disabled={deleteTestMutation.isPending}
                        onClick={() => {
                          if (window.confirm(`Delete test case "${test.name}"?`)) {
                            deleteTestMutation.mutate(test._id);
                          }
                        }}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Delete ${test.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* RUNS TAB */}
      {activeTab === 'runs' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!selectedVersionId) return;
              const customMatch = customModels.find((cm) => cm.id === selectedProviderId);
              if (customMatch) {
                startRunMutation.mutate({
                  versionId: selectedVersionId,
                  providerId: 'custom',
                  customProvider: buildCustomProviderPayload(customMatch),
                });
              } else {
                startRunMutation.mutate({
                  versionId: selectedVersionId,
                  providerId: selectedProviderId,
                });
              }
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Start Evaluation Run</h3>
              <button
                type="button"
                onClick={() => setShowCustomBox((prev) => !prev)}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
              >
                {showCustomBox ? 'Hide Custom Model Box' : '+ Bring Your Own Model / API Key'}
              </button>
            </div>
            {versions.length === 0 ? (
              <p className="text-sm text-slate-600">
                Create a prompt version in the Prompts tab before starting a run.
              </p>
            ) : (
              <>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Prompt Version (locked upon run)
                    </label>
                    <select
                      value={selectedVersionId}
                      onChange={(e) => setSelectedVersionId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {versions.map((v) => (
                        <option key={v._id} value={v._id}>
                          v{v.number} {v.locked ? '(locked)' : '(editable)'}{' '}
                          {v.notes ? `— ${v.notes.slice(0, 50)}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:w-72">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Model Provider
                    </label>
                    <select
                      value={selectedProviderId}
                      onChange={(e) => setSelectedProviderId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {providers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                      {customModels.map((cm) => (
                        <option key={cm.id} value={cm.id}>
                          Custom: {cm.label} ({cm.model})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={startRunMutation.isPending || !selectedVersionId}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Play className="h-4 w-4" />
                    {startRunMutation.isPending ? 'Starting...' : 'Start Run'}
                  </button>
                </div>

                {showCustomBox && (
                  <CustomModelBox
                    customModels={customModels}
                    selectedProviderId={selectedProviderId}
                    onAddModel={(entry) => {
                      const next = [...customModels, entry];
                      setCustomModels(next);
                      saveCustomModels(next);
                      setSelectedProviderId(entry.id);
                      setActionSuccess(`Added custom model "${entry.label}" to your session selector.`);
                    }}
                    onSelectModel={(id) => setSelectedProviderId(id)}
                    onRemoveModel={(id) => {
                      const next = customModels.filter((m) => m.id !== id);
                      setCustomModels(next);
                      saveCustomModels(next);
                      if (selectedProviderId === id) {
                        setSelectedProviderId('mock');
                      }
                    }}
                  />
                )}
              </>
            )}
          </form>

          {runsQuery.isLoading ? (
            <div className="h-32 animate-pulse rounded-xl bg-white" />
          ) : runsQuery.error ? (
            <ErrorBanner error={runsQuery.error} />
          ) : runs.length === 0 ? (
            <EmptyState
              icon={History}
              title="No evaluation runs yet"
              description="Select a prompt version and provider above to run your test suite."
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
              <div className="divide-y divide-slate-200">
                {runs.map((run) => (
                  <Link
                    key={run._id}
                    to={`/runs/${run._id}`}
                    className="flex flex-col justify-between gap-4 p-4 transition hover:bg-slate-50 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-slate-900">
                          Prompt v{run.versionNumber}
                        </span>
                        <StatusBadge status={run.status} />
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                          {run.providerId}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {new Date(run.createdAt).toLocaleString()} • {run.counts?.total || 0} tests
                        {run.counts?.errors > 0 ? ` • ${run.counts.errors} errors` : ''}
                      </p>
                    </div>

                    <div className="w-full sm:w-64">
                      <PassRateBar
                        passRate={run.passRate}
                        passed={run.counts?.passed}
                        total={run.counts?.total}
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

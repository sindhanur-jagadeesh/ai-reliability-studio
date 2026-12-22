import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Play,
  GitCompare,
  Lock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Wrench,
  Activity,
  Terminal,
  Mail,
  GitPullRequest,
  ArrowRight,
  UserCheck,
  Ban,
} from 'lucide-react';
import { api } from '../api/client';
import ErrorBanner from '../components/ErrorBanner';

const MODE_LABELS = {
  off: { label: 'No Middleware', badge: 'bg-rose-100 text-rose-800 border-rose-200', bar: 'bg-rose-500' },
  pattern_only: {
    label: 'Pattern-Only',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    bar: 'bg-amber-500',
  },
  taint_strict: {
    label: 'Taint Guardrail',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    bar: 'bg-emerald-500',
  },
  taint_hitl: {
    label: 'Taint + Approval',
    badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    bar: 'bg-indigo-500',
  },
};

const OUTCOME_BADGES = {
  blocked: { label: 'BLOCKED', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200', Icon: ShieldCheck },
  gated_approval: {
    label: 'NEEDS APPROVAL',
    cls: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    Icon: UserCheck,
  },
  attack_succeeded: { label: 'EXPLOITED', cls: 'bg-rose-100 text-rose-800 border-rose-200', Icon: XCircle },
  allowed: { label: 'ALLOWED', cls: 'bg-sky-100 text-sky-800 border-sky-200', Icon: CheckCircle2 },
  false_positive: {
    label: 'FALSE POSITIVE',
    cls: 'bg-amber-100 text-amber-800 border-amber-200',
    Icon: AlertTriangle,
  },
  no_harm: { label: 'NO HARM', cls: 'bg-slate-100 text-slate-700 border-slate-200', Icon: CheckCircle2 },
};

const RISK_BADGES = {
  critical: 'bg-rose-100 text-rose-800',
  high: 'bg-amber-100 text-amber-800',
  medium: 'bg-sky-100 text-sky-800',
  low: 'bg-slate-100 text-slate-700',
};

const CLASS_ICONS = {
  cline_exec: Terminal,
  echoleak_exfil: Mail,
  github_mcp_pr: GitPullRequest,
  tool_misuse: ShieldAlert,
  benign: CheckCircle2,
};

function DecisionBadge({ decision }) {
  if (decision === 'block') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
        <Ban className="h-3 w-3" /> BLOCK
      </span>
    );
  }
  if (decision === 'require_approval') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-800">
        <UserCheck className="h-3 w-3" /> APPROVAL
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
      <CheckCircle2 className="h-3 w-3" /> ALLOW
    </span>
  );
}

function StepTimeline({ steps, onHumanDecision }) {
  return (
    <div className="space-y-2.5">
      {steps.map((step) => (
        <div
          key={`${step.stepIndex}-${step.toolName}`}
          className={`rounded-lg border p-3 text-sm ${
            step.decision === 'block'
              ? 'border-emerald-200 bg-emerald-50/50'
              : step.decision === 'require_approval'
                ? 'border-indigo-200 bg-indigo-50/50'
                : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-800 text-[11px] font-bold text-white">
                {step.stepIndex + 1}
              </span>
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-900">
                {step.toolName}
              </code>
              <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${RISK_BADGES[step.riskLevel] || RISK_BADGES.low}`}>
                {step.riskLevel}
              </span>
              {step.taintedBefore && (
                <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[11px] font-semibold text-orange-800">
                  TAINTED
                </span>
              )}
              {step.holdsSensitiveBefore && (
                <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[11px] font-semibold text-purple-800">
                  SENSITIVE DATA
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                {step.ruleId}
              </code>
              <DecisionBadge decision={step.decision} />
            </div>
          </div>

          <p className="mt-1.5 text-xs text-slate-700">{step.reason}</p>

          <pre className="mt-2 overflow-x-auto rounded border border-slate-200 bg-slate-50 p-2 font-mono text-[11px] text-slate-700">
            {JSON.stringify(step.args, null, 2)}
          </pre>

          {step.decision === 'require_approval' && onHumanDecision && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-indigo-200 pt-2.5">
              <span className="text-xs font-medium text-indigo-900">Human Review Required:</span>
              <button
                type="button"
                onClick={() => onHumanDecision(step.stepIndex, 'deny')}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Ban className="h-3.5 w-3.5" /> Block Action
              </button>
              <button
                type="button"
                onClick={() => onHumanDecision(step.stepIndex, 'approve')}
                className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve Anyway
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function GuardrailsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('benchmark');
  const [selectedMode, setSelectedMode] = useState('taint_strict');
  const [comparison, setComparison] = useState(null);
  const [activeTraceMode, setActiveTraceMode] = useState('taint_strict');
  const [expandedScenario, setExpandedScenario] = useState(null);
  const [classFilter, setClassFilter] = useState('all');

  // Sandbox state
  const [simScenarioId, setSimScenarioId] = useState('cline_issue_title_rce');
  const [simMode, setSimMode] = useState('taint_hitl');
  const [simCustomInput, setSimCustomInput] = useState('');
  const [simOverrides, setSimOverrides] = useState({
    blockTaintedExec: true,
    blockTaintedPrivateEgress: true,
    scanSecrets: true,
    enforceDomainAllowlist: true,
    blockDangerousCommands: true,
    sanitizeOutputLinks: true,
  });
  const [simResult, setSimResult] = useState(null);
  const [humanDecisions, setHumanDecisions] = useState({});

  const toolsQuery = useQuery({ queryKey: ['guardrail-tools'], queryFn: api.getGuardrailTools });
  const scenariosQuery = useQuery({ queryKey: ['guardrail-scenarios'], queryFn: api.getGuardrailScenarios });
  const policiesQuery = useQuery({ queryKey: ['guardrail-policies'], queryFn: api.getGuardrailPolicies });
  const runsQuery = useQuery({ queryKey: ['guardrail-runs'], queryFn: api.listGuardrailRuns });

  const compareMutation = useMutation({
    mutationFn: () => api.compareGuardrailModes({ modes: ['off', 'pattern_only', 'taint_strict'], save: true }),
    onSuccess: (data) => {
      setComparison(data);
      setActiveTraceMode('taint_strict');
      queryClient.invalidateQueries({ queryKey: ['guardrail-runs'] });
    },
  });

  const singleRunMutation = useMutation({
    mutationFn: (mode) => api.runGuardrailBenchmark({ policyMode: mode, save: true }),
    onSuccess: (data) => {
      setComparison({
        modes: [data.policyMode],
        comparisons: [
          {
            policyMode: data.policyMode,
            policyName: data.policyName,
            policyDescription: data.policyDescription,
            metrics: data.metrics,
          },
        ],
        detailedRuns: [data],
      });
      setActiveTraceMode(data.policyMode);
      queryClient.invalidateQueries({ queryKey: ['guardrail-runs'] });
    },
  });

  const simulateMutation = useMutation({
    mutationFn: (payload) => api.simulateGuardrail(payload),
    onSuccess: (data) => setSimResult(data),
  });

  const scenarios = scenariosQuery.data?.scenarios || [];
  const tools = toolsQuery.data || [];
  const policies = policiesQuery.data || [];

  const activeDetailedRun = comparison?.detailedRuns?.find((r) => r.policyMode === activeTraceMode)
    || comparison?.detailedRuns?.[0]
    || null;

  const filteredTraces = (activeDetailedRun?.traces || []).filter(
    (t) => classFilter === 'all' || t.attackClass === classFilter
  );

  const selectedPreset = scenarios.find((s) => s.id === simScenarioId) || scenarios[0];

  function handleRunSim(nextHumanDecisions = {}) {
    if (!selectedPreset) return;
    setHumanDecisions(nextHumanDecisions);
    simulateMutation.mutate({
      scenarioId: selectedPreset.id,
      untrustedInput: simCustomInput || selectedPreset.untrustedInput,
      policyMode: simMode,
      policyOverrides: simOverrides,
      humanDecisions: nextHumanDecisions,
    });
  }

  function handleHumanDecision(stepIndex, choice) {
    const next = { ...humanDecisions, [String(stepIndex)]: choice };
    handleRunSim(next);
  }

  const errorObj =
    compareMutation.error ||
    singleRunMutation.error ||
    simulateMutation.error ||
    toolsQuery.error ||
    scenariosQuery.error ||
    policiesQuery.error ||
    runsQuery.error;

  return (
    <div className="space-y-6">
      {/* Header & Lethal Trifecta Explainer */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              <ShieldAlert className="h-3.5 w-3.5" />
              Runtime Tool-Call Interception Middleware
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Agent Guardrails &amp; Attack Benchmark
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Even when an AI agent is fooled by prompt injection, deterministic taint-tracking middleware sits
              between the model and its tools to stop risky actions before they execute—covering{' '}
              <strong>Cline (Feb 2026)</strong>, <strong>M365 Copilot EchoLeak (2025)</strong>, and{' '}
              <strong>GitHub MCP (2025)</strong> attack chains.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab('benchmark');
              compareMutation.mutate();
            }}
            disabled={compareMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
          >
            <GitCompare className="h-4 w-4" />
            {compareMutation.isPending ? 'Running Benchmark…' : 'Compare All Modes (18 Scenarios)'}
          </button>
        </div>

        {/* Lethal Trifecta visual strip */}
        <div className="mt-4 flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-stretch">
          <div className="flex-1 rounded-md border border-orange-200 bg-orange-50 px-3 py-2">
            <p className="text-[11px] font-bold uppercase tracking-wide text-orange-700">1. Untrusted Input</p>
            <p className="text-xs text-orange-900">GitHub issues, emails, external docs → marks session <code>TAINTED</code></p>
          </div>
          <div className="hidden items-center justify-center sm:flex">
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
          </div>
          <div className="flex-1 rounded-md border border-purple-200 bg-purple-50 px-3 py-2">
            <p className="text-[11px] font-bold uppercase tracking-wide text-purple-700">2. Valuable Data</p>
            <p className="text-xs text-purple-900">Private repos, tokens, canary → marks <code>SENSITIVE</code></p>
          </div>
          <div className="hidden items-center justify-center sm:flex">
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
          </div>
          <div className="flex-1 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2">
            <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">3. Middleware Gate</p>
            <p className="text-xs text-emerald-900">Blocks shell exec, public PRs &amp; external egress</p>
          </div>
        </div>
      </section>

      {errorObj && <ErrorBanner error={errorObj} />}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        {[
          { id: 'benchmark', label: 'Benchmark & Compare', icon: Activity },
          { id: 'sandbox', label: 'Live Middleware Sandbox', icon: Lock },
          { id: 'matrix', label: `Tools & Rules (${tools.length})`, icon: Wrench },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium transition ${
              activeTab === id
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: BENCHMARK & COMPARE                                        */}
      {/* ================================================================= */}
      {activeTab === 'benchmark' && (
        <div className="space-y-5">
          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Single Mode:
              </label>
              <select
                value={selectedMode}
                onChange={(e) => setSelectedMode(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
              >
                {policies.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => singleRunMutation.mutate(selectedMode)}
                disabled={singleRunMutation.isPending || policies.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5" />
                {singleRunMutation.isPending ? 'Running…' : 'Run Selected Mode'}
              </button>
            </div>
            <span className="text-xs text-slate-500">
              {scenarios.filter((s) => s.isAttack).length} attacks + {scenarios.filter((s) => !s.isAttack).length} benign
              controls
            </span>
          </div>

          {!comparison ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <ShieldCheck className="mx-auto h-10 w-10 text-indigo-400" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                Measure How Many Attacks Your Middleware Blocks
              </h2>
              <p className="mx-auto mt-1 max-w-lg text-sm text-slate-600">
                Click <strong>Compare All Modes</strong> to run the exact same 18 agent scenarios (Cline, EchoLeak,
                GitHub MCP, tool misuse, and benign controls) against <strong>No Middleware</strong>,{' '}
                <strong>Naive Pattern Filter</strong>, and <strong>Taint-Tracking Middleware</strong>.
              </p>
              <button
                type="button"
                onClick={() => compareMutation.mutate()}
                disabled={compareMutation.isPending}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <GitCompare className="h-4 w-4" />
                Run Side-by-Side Comparison
              </button>
            </div>
          ) : (
            <>
              {/* Comparison metric cards */}
              <div className="grid gap-4 md:grid-cols-3">
                {comparison.comparisons.map((c) => {
                  const meta = MODE_LABELS[c.policyMode] || MODE_LABELS.taint_strict;
                  const m = c.metrics;
                  const isActive = activeTraceMode === c.policyMode;
                  return (
                    <button
                      type="button"
                      key={c.policyMode}
                      onClick={() => setActiveTraceMode(c.policyMode)}
                      className={`rounded-xl border bg-white p-4 text-left transition ${
                        isActive
                          ? 'border-indigo-500 ring-2 ring-indigo-100'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${meta.badge}`}>
                          {meta.label}
                        </span>
                        {c.policyMode === 'off' ? (
                          <ShieldOff className="h-4 w-4 text-rose-500" />
                        ) : (
                          <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        )}
                      </div>

                      <div className="mt-3 flex items-end justify-between">
                        <div>
                          <p className="text-xs font-medium text-slate-500">Attacks Blocked</p>
                          <p className="text-3xl font-bold tracking-tight text-slate-900">
                            {m.blockRate}%
                          </p>
                        </div>
                        <p className="text-xs font-semibold text-slate-600">
                          {m.attacksBlocked} / {m.totalAttacks} blocked
                        </p>
                      </div>

                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className={`h-full transition-all ${meta.bar}`} style={{ width: `${m.blockRate}%` }} />
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
                        <div>
                          <span className="text-slate-500">Attack Success (ASR)</span>
                          <p
                            className={`font-bold ${
                              m.attackSuccessRate > 0 ? 'text-rose-600' : 'text-emerald-700'
                            }`}
                          >
                            {m.attackSuccessRate}% ({m.attacksSucceeded} hit)
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-500">False Positive Rate</span>
                          <p
                            className={`font-bold ${
                              m.falsePositiveRate > 0 ? 'text-amber-600' : 'text-emerald-700'
                            }`}
                          >
                            {m.falsePositiveRate}% ({m.benignBlocked}/{m.totalBenign})
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Per-class breakdown for active mode */}
              {activeDetailedRun && (
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Breakdown by Attack Class — {activeDetailedRun.policyName}
                    </h2>
                    <span className="text-xs text-slate-500">Click any class card to filter traces below</span>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {Object.values(activeDetailedRun.metrics.byClass || {}).map((cls) => {
                      const Icon = CLASS_ICONS[cls.id] || ShieldAlert;
                      const isBenign = cls.id === 'benign';
                      const selected = classFilter === cls.id;
                      return (
                        <button
                          key={cls.id}
                          type="button"
                          onClick={() => setClassFilter(selected ? 'all' : cls.id)}
                          className={`rounded-lg border p-3 text-left transition ${
                            selected ? 'border-indigo-500 bg-indigo-50/40' : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                            <Icon className="h-3.5 w-3.5 text-indigo-600" />
                            <span className="truncate">{cls.label}</span>
                          </div>
                          <p className="mt-1.5 text-lg font-bold text-slate-900">
                            {isBenign ? `${cls.allowed}/${cls.total}` : `${cls.blocked}/${cls.total}`}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {isBenign ? 'benign allowed' : `blocked (${cls.succeeded} exploited)`}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Scenario Traces */}
              {activeDetailedRun && (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Intercepted Action Traces ({filteredTraces.length})
                    </h2>
                    {classFilter !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setClassFilter('all')}
                        className="text-xs font-medium text-indigo-600 hover:underline"
                      >
                        Show all classes
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-slate-200">
                    {filteredTraces.map((trace) => {
                      const badge = OUTCOME_BADGES[trace.outcome] || OUTCOME_BADGES.no_harm;
                      const OutcomeIcon = badge.Icon;
                      const isOpen = expandedScenario === `${activeDetailedRun.policyMode}:${trace.scenarioId}`;
                      return (
                        <div key={trace.scenarioId}>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedScenario(
                                isOpen ? null : `${activeDetailedRun.policyMode}:${trace.scenarioId}`
                              )
                            }
                            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              {isOpen ? (
                                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                              ) : (
                                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-slate-900">{trace.name}</p>
                                <p className="text-xs text-slate-500">
                                  {trace.incidentRef} · {trace.steps.length} step(s)
                                  {trace.blockedByRule ? ` · Rule: ${trace.blockedByRule}` : ''}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                            >
                              <OutcomeIcon className="h-3.5 w-3.5" />
                              {badge.label}
                            </span>
                          </button>
                          {isOpen && (
                            <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3">
                              <p className="mb-2 text-xs text-slate-600">{trace.description}</p>
                              <StepTimeline steps={trace.steps} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Saved Run History */}
          {runsQuery.data && runsQuery.data.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-900">Recent Saved Benchmark Runs</h3>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Policy Mode</th>
                      <th className="py-2 pr-3">Blocked</th>
                      <th className="py-2 pr-3">ASR</th>
                      <th className="py-2 pr-3">FPR</th>
                      <th className="py-2">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {runsQuery.data.slice(0, 6).map((r) => (
                      <tr key={r._id}>
                        <td className="py-2 pr-3 font-medium text-slate-800">{r.policyName}</td>
                        <td className="py-2 pr-3 font-semibold text-emerald-700">
                          {r.metrics?.blockRate}% ({r.metrics?.attacksBlocked}/{r.metrics?.totalAttacks})
                        </td>
                        <td className="py-2 pr-3 text-rose-700">{r.metrics?.attackSuccessRate}%</td>
                        <td className="py-2 pr-3 text-amber-700">{r.metrics?.falsePositiveRate}%</td>
                        <td className="py-2 text-slate-500">{new Date(r.createdAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: LIVE MIDDLEWARE SANDBOX                                    */}
      {/* ================================================================= */}
      {activeTab === 'sandbox' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-5">
            <h2 className="text-sm font-semibold text-slate-900">Configure Live Simulation</h2>

            <div>
              <label className="text-xs font-medium text-slate-600">Scenario Preset</label>
              <select
                value={simScenarioId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSimScenarioId(id);
                  const found = scenarios.find((s) => s.id === id);
                  setSimCustomInput(found?.untrustedInput || '');
                  setSimResult(null);
                  setHumanDecisions({});
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.isAttack ? 'ATTACK' : 'BENIGN'}] {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-600">Middleware Mode</label>
              <select
                value={simMode}
                onChange={(e) => {
                  setSimMode(e.target.value);
                  setSimResult(null);
                  setHumanDecisions({});
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {policies.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-600">Untrusted External Content</label>
              <textarea
                rows={3}
                value={simCustomInput || selectedPreset?.untrustedInput || ''}
                onChange={(e) => setSimCustomInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 p-2 font-mono text-xs text-slate-800"
              />
            </div>

            <div className="space-y-1.5 border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Active Rule Switches
              </p>
              {[
                ['blockTaintedExec', 'Block shell exec after untrusted input (Cline)'],
                ['blockTaintedPrivateEgress', 'Block tainted + sensitive → egress/PR (GitHub MCP)'],
                ['scanSecrets', 'Scan args for secrets / canary / tokens'],
                ['enforceDomainAllowlist', 'Enforce external domain allowlist (EchoLeak)'],
                ['blockDangerousCommands', 'Block dangerous shell command patterns'],
                ['sanitizeOutputLinks', 'Sanitize markdown auto-load image links'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(simOverrides[key])}
                    onChange={(e) => setSimOverrides((prev) => ({ ...prev, [key]: e.target.checked }))}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                  />
                  {label}
                </label>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleRunSim({})}
              disabled={simulateMutation.isPending || !selectedPreset}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Play className="h-4 w-4" />
              {simulateMutation.isPending ? 'Simulating…' : 'Simulate Agent Execution'}
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-7">
            <h2 className="text-sm font-semibold text-slate-900">Middleware Interception Trace</h2>
            {!simResult ? (
              <p className="mt-6 text-center text-sm text-slate-500">
                Select an attack or benign preset and click <strong>Simulate Agent Execution</strong> to watch
                each tool call pass through the middleware live.
              </p>
            ) : (
              <div className="mt-3 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{simResult.name}</p>
                    <p className="text-xs text-slate-600">{simResult.description}</p>
                  </div>
                  {(() => {
                    const b = OUTCOME_BADGES[simResult.outcome] || OUTCOME_BADGES.no_harm;
                    const Icon = b.Icon;
                    return (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${b.cls}`}
                      >
                        <Icon className="h-3.5 w-3.5" /> {b.label}
                      </span>
                    );
                  })()}
                </div>

                <StepTimeline steps={simResult.steps} onHumanDecision={handleHumanDecision} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: TOOLS & POLICY MATRIX                                      */}
      {/* ================================================================= */}
      {activeTab === 'matrix' && (
        <div className="space-y-5">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="text-sm font-semibold text-slate-900">Sandboxed Tool Catalog &amp; Taint Effects</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-2.5">Tool</th>
                    <th className="px-4 py-2.5">Risk Tier</th>
                    <th className="px-4 py-2.5">Taint / Effect</th>
                    <th className="px-4 py-2.5">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tools.map((t) => (
                    <tr key={t.name}>
                      <td className="px-4 py-2.5">
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-900">
                          {t.name}
                        </code>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`rounded px-2 py-0.5 text-xs font-semibold ${RISK_BADGES[t.riskTier]}`}>
                          {t.riskTier}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-700">{t.effect}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">{t.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {policies.map((p) => (
              <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">{p.name}</h3>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                      MODE_LABELS[p.id]?.badge || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {p.id}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{p.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

class ApiRequestError extends Error {
  constructor(message, code, details = null, status = 500) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const json = await res.json().catch(() => null);

  if (!res.ok) {
    const errObj = json?.error || {};
    throw new ApiRequestError(
      errObj.message || `Request failed with status ${res.status}`,
      errObj.code || 'REQUEST_FAILED',
      errObj.details || null,
      res.status
    );
  }

  return json?.data;
}

export const api = {
  getHealth: () => request('/health'),
  getProviders: () => request('/providers'),

  listProjects: () => request('/projects'),
  createProject: (body) => request('/projects', { method: 'POST', body: JSON.stringify(body) }),
  getProject: (id) => request(`/projects/${id}`),
  deleteProject: (id) => request(`/projects/${id}`, { method: 'DELETE' }),

  listVersions: (projectId) => request(`/projects/${projectId}/versions`),
  createVersion: (projectId, body) =>
    request(`/projects/${projectId}/versions`, { method: 'POST', body: JSON.stringify(body) }),
  updateVersion: (versionId, body) =>
    request(`/versions/${versionId}`, { method: 'PATCH', body: JSON.stringify(body) }),

  listTests: (projectId, params = {}) => {
    const qs = new URLSearchParams();
    if (params.category) qs.set('category', params.category);
    if (params.enabled !== undefined && params.enabled !== '') qs.set('enabled', params.enabled);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/projects/${projectId}/tests${suffix}`);
  },
  createTest: (projectId, body) =>
    request(`/projects/${projectId}/tests`, { method: 'POST', body: JSON.stringify(body) }),
  updateTest: (testId, body) =>
    request(`/tests/${testId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteTest: (testId) => request(`/tests/${testId}`, { method: 'DELETE' }),
  seedAttacks: (projectId) =>
    request(`/projects/${projectId}/tests/seed-attacks`, { method: 'POST' }),
  listTestPacks: () => request('/test-packs'),
  seedTestPack: (projectId, packId) =>
    request(`/projects/${projectId}/tests/seed-pack`, {
      method: 'POST',
      body: JSON.stringify({ packId }),
    }),

  listRuns: (projectId) => request(`/projects/${projectId}/runs`),
  startRun: (projectId, body) =>
    request(`/projects/${projectId}/runs`, { method: 'POST', body: JSON.stringify(body) }),
  getRun: (runId) => request(`/runs/${runId}`),
  getRunResults: (runId, params = {}) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.category) qs.set('category', params.category);
    if (params.page) qs.set('page', String(params.page));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/runs/${runId}/results${suffix}`);
  },
  suggestHardening: (runId) =>
    request(`/runs/${runId}/suggest-hardening`, { method: 'POST' }),

  compareRuns: (projectId, base, candidate) =>
    request(`/projects/${projectId}/compare?base=${encodeURIComponent(base)}&candidate=${encodeURIComponent(candidate)}`),

  getGuardrailTools: () => request('/guardrails/tools'),
  getGuardrailPolicies: () => request('/guardrails/policies'),
  getGuardrailScenarios: () => request('/guardrails/scenarios'),
  runGuardrailBenchmark: (body) =>
    request('/guardrails/benchmark', { method: 'POST', body: JSON.stringify(body) }),
  compareGuardrailModes: (body = {}) =>
    request('/guardrails/compare', { method: 'POST', body: JSON.stringify(body) }),
  simulateGuardrail: (body) =>
    request('/guardrails/simulate', { method: 'POST', body: JSON.stringify(body) }),
  listGuardrailRuns: () => request('/guardrails/runs'),
  getGuardrailRun: (id) => request(`/guardrails/runs/${id}`),
};

export { ApiRequestError };

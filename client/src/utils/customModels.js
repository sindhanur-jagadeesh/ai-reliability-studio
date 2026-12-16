const STORAGE_KEY = 'ai_reliability_custom_models';

export function loadCustomModels() {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomModels(models) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(models));
  } catch {
    // ignore storage quota errors
  }
}

export function isLocalBaseUrl(url) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(String(url || '').trim());
}

export function buildCustomProviderPayload(modelEntry) {
  if (!modelEntry) return undefined;
  return {
    apiFormat: modelEntry.apiFormat || 'openai',
    label: modelEntry.label || modelEntry.model,
    baseUrl: modelEntry.baseUrl,
    model: modelEntry.model,
    apiKey: modelEntry.apiKey || '',
  };
}

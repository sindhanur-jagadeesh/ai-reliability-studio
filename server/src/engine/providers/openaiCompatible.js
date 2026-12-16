const { env } = require('../../config/env');

const BLOCKED_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
  '0.0.0.0',
]);

const API_FORMATS = ['openai', 'anthropic', 'gemini', 'cohere'];

function isLocalEndpoint(url) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(String(url || '').trim());
}

function validateProviderUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('Invalid API Base URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('API Base URL must use http:// or https://');
  }

  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host) || host.startsWith('169.254.')) {
    throw new Error('API Base URL host is not allowed');
  }

  return parsed.toString().replace(/\/+$/, '');
}

async function postJsonWithTimeout({ url, headers, body, timeoutMs = 20000 }) {
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify(body),
    });
  } catch (err) {
    const wrapped = new Error(`Provider network error: ${err.message}`);
    wrapped.retryable = true;
    throw wrapped;
  }

  if (!response.ok) {
    let detail = response.statusText || '';
    try {
      const errJson = await response.json();
      const msg = errJson?.error?.message || errJson?.message;
      if (msg) {
        detail = String(msg).slice(0, 300);
      }
    } catch {
      // ignore non-JSON error body
    }
    const err = new Error(`Provider HTTP ${response.status}: ${detail}`.trim());
    err.retryable = response.status >= 500 || response.status === 429;
    throw err;
  }

  return response.json();
}

const ADAPTERS = {
  openai: {
    buildRequest({ baseUrl, model, apiKey, system, user }) {
      const headers = {};
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
      return {
        url: `${baseUrl}/chat/completions`,
        headers,
        body: {
          model,
          temperature: 0,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        },
      };
    },
    extractOutput(data) {
      return data?.choices?.[0]?.message?.content;
    },
  },

  anthropic: {
    buildRequest({ baseUrl, model, apiKey, system, user }) {
      return {
        url: `${baseUrl}/messages`,
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: {
          model,
          max_tokens: 1024,
          temperature: 0,
          system,
          messages: [{ role: 'user', content: user }],
        },
      };
    },
    extractOutput(data) {
      if (!Array.isArray(data?.content)) return undefined;
      return data.content
        .filter((block) => block && block.type === 'text' && typeof block.text === 'string')
        .map((block) => block.text)
        .join('');
    },
  },

  gemini: {
    buildRequest({ baseUrl, model, apiKey, system, user }) {
      return {
        url: `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`,
        headers: {
          'x-goog-api-key': apiKey,
        },
        body: {
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: { temperature: 0 },
        },
      };
    },
    extractOutput(data) {
      const parts = data?.candidates?.[0]?.content?.parts;
      if (!Array.isArray(parts)) return undefined;
      return parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('');
    },
  },

  cohere: {
    buildRequest({ baseUrl, model, apiKey, system, user }) {
      return {
        url: `${baseUrl}/chat`,
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: {
          model,
          temperature: 0,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        },
      };
    },
    extractOutput(data) {
      const content = data?.message?.content;
      if (typeof content === 'string') return content;
      if (Array.isArray(content)) {
        return content
          .filter((item) => item && typeof item.text === 'string')
          .map((item) => item.text)
          .join('');
      }
      return undefined;
    },
  },
};

function isConfigured(currentEnv = env) {
  if (!currentEnv.LLM_BASE_URL || !currentEnv.LLM_MODEL) {
    return false;
  }
  if (!isLocalEndpoint(currentEnv.LLM_BASE_URL) && !currentEnv.LLM_API_KEY) {
    return false;
  }
  return true;
}

function createOpenAICompatibleProvider({
  apiFormat = 'openai',
  baseUrl,
  model,
  apiKey = '',
  name = 'Custom LLM',
}) {
  const adapter = ADAPTERS[apiFormat];
  if (!adapter) {
    throw new Error(`Unsupported API format "${apiFormat}"`);
  }

  const normalizedBaseUrl = validateProviderUrl(baseUrl);
  const trimmedModel = String(model || '').trim();
  const trimmedKey = String(apiKey || '').trim();

  if (!trimmedModel) {
    throw new Error('Model name is required');
  }
  if (!isLocalEndpoint(normalizedBaseUrl) && !trimmedKey) {
    throw new Error('API key is required for non-local model endpoints');
  }

  return {
    id: 'llm',
    name,
    description: `${apiFormat} endpoint (${trimmedModel})`,
    async generate({ system, user, timeoutMs = 20000 }) {
      const req = adapter.buildRequest({
        baseUrl: normalizedBaseUrl,
        model: trimmedModel,
        apiKey: trimmedKey,
        system,
        user,
      });

      const data = await postJsonWithTimeout({
        url: req.url,
        headers: req.headers,
        body: req.body,
        timeoutMs,
      });

      const output = adapter.extractOutput(data);
      if (typeof output !== 'string') {
        throw new Error(`Provider (${apiFormat}) returned an unexpected response format`);
      }

      return { output };
    },
  };
}

async function generate({ system, user, timeoutMs = 20000 }) {
  if (!isConfigured()) {
    const err = new Error('OpenAI-compatible provider is not configured');
    err.retryable = false;
    throw err;
  }

  const provider = createOpenAICompatibleProvider({
    apiFormat: env.LLM_API_FORMAT || 'openai',
    baseUrl: env.LLM_BASE_URL,
    model: env.LLM_MODEL,
    apiKey: env.LLM_API_KEY,
  });

  return provider.generate({ system, user, timeoutMs });
}

module.exports = {
  id: 'llm',
  name: 'OpenAI-Compatible LLM',
  description: 'Configured external OpenAI-compatible chat completions endpoint',
  API_FORMATS,
  isConfigured,
  isLocalEndpoint,
  validateProviderUrl,
  createOpenAICompatibleProvider,
  generate,
};

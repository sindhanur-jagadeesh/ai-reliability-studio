const { env } = require('../../config/env');

const BLOCKED_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
  'metadata.azure.internal',
  '0.0.0.0',
  '::',
  '::1',
]);

const API_FORMATS = ['openai', 'anthropic', 'gemini', 'cohere'];

function isLocalEndpoint(url) {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(String(url || '').trim());
}

function isPrivateOrReservedIpv4(host) {
  // Reject integer/hex/octal single-label or shorthand numeric IPv4 obfuscations (e.g. 2130706433, 0x7f000001)
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }
  const parts = host.split('.');
  if (parts.length !== 4 || !parts.every((p) => /^\d+$/.test(p))) {
    return false;
  }
  // Reject leading-zero octal octets (e.g. 0177.0.0.1)
  if (parts.some((p) => p.length > 1 && p.startsWith('0'))) {
    return true;
  }
  const nums = parts.map(Number);
  if (nums.some((n) => n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = nums;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isLoopbackHost(host) {
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host === '::1') return true;
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  return false;
}

function isBlockedIpv6(host) {
  if (!host.includes(':')) return false;
  const normalized = host.toLowerCase();
  if (
    normalized === '::1' ||
    normalized === '::' ||
    normalized.startsWith('fe80:') ||
    normalized.startsWith('fc') ||
    normalized.startsWith('fd') ||
    normalized.startsWith('::ffff:')
  ) {
    return true;
  }
  return false;
}

function validateProviderUrl(rawUrl, options = {}) {
  const allowLocal =
    typeof options.allowLocal === 'boolean' ? options.allowLocal : env.NODE_ENV !== 'production';

  const trimmed = String(rawUrl || '').trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid API Base URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('API Base URL must use http:// or https://');
  }

  // Catch obfuscated integer/hex/octal IPv4 before WHATWG URL normalizes it to 127.0.0.1
  const rawHostMatch = trimmed.match(/^https?:\/\/([^/:?#]+)/i);
  const rawHost = rawHostMatch ? rawHostMatch[1].toLowerCase() : '';
  if (/^\d+$/.test(rawHost) || /^0x[0-9a-f]+$/i.test(rawHost)) {
    throw new Error('API Base URL host is not allowed');
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    BLOCKED_HOSTS.has(host) ||
    host.startsWith('169.254.') ||
    isBlockedIpv6(host) ||
    isPrivateOrReservedIpv4(host)
  ) {
    throw new Error('API Base URL host is not allowed');
  }

  if (!allowLocal && isLoopbackHost(host)) {
    throw new Error('Localhost provider URLs are disabled in production');
  }

  return parsed.toString().replace(/\/+$/, '');
}

async function postJsonWithTimeout({ url, headers, body, timeoutMs = 20000 }) {
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      redirect: 'error',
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

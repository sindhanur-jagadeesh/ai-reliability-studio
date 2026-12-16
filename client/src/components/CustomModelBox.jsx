import { useState } from 'react';
import { Plus, Eye, EyeOff, KeyRound, Trash2, Cpu } from 'lucide-react';
import { isLocalBaseUrl } from '../utils/customModels';

const API_FORMATS = [
  {
    value: 'openai',
    label: 'OpenAI & Compatible (OpenAI, Grok, Groq, OpenRouter, DeepSeek, Ollama)',
    defaultBaseUrl: 'https://api.openai.com/v1',
  },
  {
    value: 'anthropic',
    label: 'Anthropic Claude (Native /v1/messages)',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
  },
  {
    value: 'gemini',
    label: 'Google Gemini (Native generateContent)',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
  },
  {
    value: 'cohere',
    label: 'Cohere (Native /v2/chat)',
    defaultBaseUrl: 'https://api.cohere.com/v2',
  },
];

const PRESETS = [
  {
    name: 'OpenAI',
    apiFormat: 'openai',
    label: 'OpenAI GPT-4o-mini',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  {
    name: 'Anthropic Claude',
    apiFormat: 'anthropic',
    label: 'Claude 3.5 Haiku',
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-3-5-haiku-latest',
  },
  {
    name: 'Google Gemini',
    apiFormat: 'gemini',
    label: 'Gemini 2.5 Flash',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.5-flash',
  },
  {
    name: 'xAI Grok',
    apiFormat: 'openai',
    label: 'xAI Grok 3 Mini',
    baseUrl: 'https://api.x.ai/v1',
    model: 'grok-3-mini',
  },
  {
    name: 'Groq',
    apiFormat: 'openai',
    label: 'Groq GPT-OSS-20B',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'openai/gpt-oss-20b',
  },
  {
    name: 'OpenRouter',
    apiFormat: 'openai',
    label: 'OpenRouter Free',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
  },
  {
    name: 'Cohere',
    apiFormat: 'cohere',
    label: 'Cohere Command A',
    baseUrl: 'https://api.cohere.com/v2',
    model: 'command-a-03-2025',
  },
  {
    name: 'Ollama (Local)',
    apiFormat: 'openai',
    label: 'Ollama Llama 3.2 1B',
    baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'llama3.2:1b',
  },
];

export default function CustomModelBox({
  customModels,
  selectedProviderId,
  onAddModel,
  onSelectModel,
  onRemoveModel,
}) {
  const [apiFormat, setApiFormat] = useState('openai');
  const [label, setLabel] = useState('');
  const [baseUrl, setBaseUrl] = useState('https://api.openai.com/v1');
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [localError, setLocalError] = useState('');
  const isHostedGlobally =
    typeof window !== 'undefined' && !isLocalBaseUrl(window.location.origin);

  const applyPreset = (preset) => {
    setApiFormat(preset.apiFormat);
    setLabel(preset.label);
    setBaseUrl(preset.baseUrl);
    setModel(preset.model);
    setLocalError('');
  };

  const handleFormatChange = (nextFormat) => {
    const prevDefault = API_FORMATS.find((f) => f.value === apiFormat)?.defaultBaseUrl;
    const nextDefault = API_FORMATS.find((f) => f.value === nextFormat)?.defaultBaseUrl || '';
    setApiFormat(nextFormat);
    if (!baseUrl.trim() || baseUrl.trim() === prevDefault) {
      setBaseUrl(nextDefault);
    }
  };

  const handleAdd = () => {
    setLocalError('');
    const trimmedUrl = baseUrl.trim();
    const trimmedModel = model.trim();
    const trimmedKey = apiKey.trim();
    const trimmedLabel = label.trim() || trimmedModel;

    if (!trimmedModel) {
      setLocalError('Please enter a model name (e.g. gpt-4o-mini, claude-3-5-haiku-latest, gemini-2.5-flash).');
      return;
    }

    try {
      const parsed = new URL(trimmedUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setLocalError('API Base URL must start with http:// or https://');
        return;
      }
    } catch {
      setLocalError('Please enter a valid API Base URL.');
      return;
    }

    if (isHostedGlobally && isLocalBaseUrl(trimmedUrl)) {
      setLocalError(
        'Localhost endpoints cannot be reached from a cloud-hosted server. Use a global HTTPS API endpoint (OpenAI, Anthropic, Gemini, Groq, OpenRouter, Cohere) or a public tunnel URL.'
      );
      return;
    }

    if (!isLocalBaseUrl(trimmedUrl) && !trimmedKey) {
      setLocalError('An API Key is required for remote endpoints.');
      return;
    }

    const newEntry = {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      apiFormat,
      label: trimmedLabel.slice(0, 60),
      baseUrl: trimmedUrl,
      model: trimmedModel,
      apiKey: trimmedKey,
    };

    onAddModel(newEntry);
    setLabel('');
    setModel('');
    setApiKey('');
  };

  return (
    <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-indigo-600" />
          <h4 className="text-xs font-bold uppercase tracking-wide text-indigo-950">
            Add Any LLM Model &amp; API Key
          </h4>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
          <KeyRound className="h-3 w-3 text-amber-600" />
          Supports OpenAI, Anthropic, Gemini, Cohere, Grok, Groq, OpenRouter &amp; Ollama. Keys stay in your browser session only.
        </span>
      </div>

      {/* Quick Presets */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-medium text-slate-600">Quick presets:</span>
        {PRESETS.filter((p) => !(isHostedGlobally && isLocalBaseUrl(p.baseUrl))).map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() => applyPreset(preset)}
            className="rounded-md border border-indigo-200 bg-white px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
          >
            {preset.name}
          </button>
        ))}
      </div>

      {localError && (
        <p className="mt-2.5 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700">
          {localError}
        </p>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">API Protocol *</label>
          <select
            value={apiFormat}
            onChange={(e) => handleFormatChange(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            {API_FORMATS.map((fmt) => (
              <option key={fmt.value} value={fmt.value}>
                {fmt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Label (optional)
          </label>
          <input
            type="text"
            maxLength={60}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Claude Haiku"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Model ID *</label>
          <input
            type="text"
            maxLength={120}
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="e.g. gpt-4o-mini"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">API Base URL *</label>
          <input
            type="url"
            maxLength={300}
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://api.openai.com/v1"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            API Key {isLocalBaseUrl(baseUrl) ? '(optional for local)' : '*'}
          </label>
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              maxLength={300}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={isLocalBaseUrl(baseUrl) ? 'Not required locally' : 'Paste API key...'}
              autoComplete="off"
              className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-9 pl-3 font-mono text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              className="absolute inset-y-0 right-0 flex items-center px-2.5 text-slate-400 hover:text-slate-700"
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {customModels.map((cm) => {
            const active = selectedProviderId === cm.id;
            return (
              <div
                key={cm.id}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                  active
                    ? 'border-indigo-500 bg-indigo-100 font-semibold text-indigo-900'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectModel(cm.id)}
                  className="hover:underline"
                >
                  [{cm.apiFormat || 'openai'}] {cm.label} ({cm.model})
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveModel(cm.id)}
                  className="rounded-full p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  aria-label={`Remove ${cm.label}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-600 bg-white px-3.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Model to Selector
        </button>
      </div>
    </div>
  );
}

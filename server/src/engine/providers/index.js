const { env } = require('../../config/env');
const mockProvider = require('./mock');
const llmProvider = require('./openaiCompatible');

function getProviders() {
  const list = [
    {
      id: mockProvider.id,
      name: mockProvider.name,
      description: mockProvider.description,
      available: true,
    },
  ];

  if (llmProvider.isConfigured()) {
    list.push({
      id: llmProvider.id,
      name: env.LLM_MODEL ? `${llmProvider.name} (${env.LLM_MODEL})` : llmProvider.name,
      description: llmProvider.description,
      available: true,
    });
  }

  return list;
}

function getProvider(providerId) {
  if (providerId === 'mock') {
    return mockProvider;
  }
  if (providerId === 'llm' && llmProvider.isConfigured()) {
    return llmProvider;
  }
  return null;
}

module.exports = {
  getProviders,
  getProvider,
};

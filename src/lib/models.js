// Ask each provider which models this API key can use, so the Settings dropdown
// never offers a retired or misspelled name.

// Shown when the live list can't be loaded. Names change often, so these are only a fallback.
export const FALLBACK_MODELS = {
  gemini: ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-2.5-pro', 'gemini-2.5-flash'],
  anthropic: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'],
  openai: ['gpt-6.1-sol', 'gpt-6.1-terra', 'gpt-6-luna'],
}

// Models that can't write a quiz: embeddings, speech, images, realtime audio, and so on
const NOT_FOR_TEXT = /embed|tts|audio|realtime|transcribe|speech|image|dall-e|whisper|moderation|search|aqa|live|computer-use|codex/i

async function listGemini(apiKey) {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', {
    headers: { 'x-goog-api-key': apiKey },
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw Object.assign(new Error(body.error?.message || `HTTP ${res.status}`), { status: res.status })
  }
  const { models = [] } = await res.json()
  return models
    .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
    .map(m => ({ id: m.name.replace(/^models\//, ''), label: m.displayName }))
    .filter(m => m.id.startsWith('gemini') && !NOT_FOR_TEXT.test(m.id))
}

async function listAnthropic(apiKey) {
  const { default: Anthropic } = await import('@anthropic-ai/sdk')
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1 })
  const models = []
  // Returned newest first
  for await (const m of client.models.list()) models.push({ id: m.id, label: m.display_name })
  return models
}

async function listOpenAI(apiKey) {
  const { default: OpenAI } = await import('openai')
  const client = new OpenAI({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1 })
  const models = []
  for await (const m of client.models.list()) models.push(m)
  return models
    .filter(m => /^(gpt-|o\d)/.test(m.id) && !NOT_FOR_TEXT.test(m.id))
    .sort((a, b) => b.created - a.created)
    .map(m => ({ id: m.id, label: null }))
}

export async function listModels(provider, apiKey) {
  if (provider === 'gemini') return listGemini(apiKey)
  if (provider === 'anthropic') return listAnthropic(apiKey)
  return listOpenAI(apiKey)
}

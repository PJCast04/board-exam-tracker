import React, { useState, useEffect, useRef, useCallback } from 'react'
import { PROVIDERS } from '../../lib/ai'
import { FALLBACK_MODELS } from '../../lib/models'

const CUSTOM = '__custom'

// Dropdown of the models this API key can actually use, loaded live from the provider.
// Falls back to a short built-in list if the provider can't be reached.
export default function ModelPicker({ providerId, apiKey, value, onChange }) {
  const provider = PROVIDERS[providerId]
  const key = apiKey?.trim()
  const [list, setList]     = useState({ status: 'idle', models: [], error: null })
  const [typing, setTyping] = useState(false)
  const latest = useRef(0)

  const load = useCallback(async () => {
    if (!key) return setList({ status: 'idle', models: [], error: null })
    const request = ++latest.current
    setList(l => ({ ...l, status: 'loading', error: null }))
    try {
      const { listModels } = await import('../../lib/models')
      const models = await listModels(providerId, key)
      // Ignore a reply that arrives after the provider or key has changed
      if (request === latest.current) setList({ status: 'ok', models, error: null })
    } catch (e) {
      const { friendlyError } = await import('../../lib/quiz/generate')
      if (request === latest.current) setList({ status: 'error', models: [], error: friendlyError(e, providerId) })
    }
  }, [providerId, key])

  // Reload when the provider or key changes, once pasting or typing has settled
  useEffect(() => {
    setTyping(false)
    const t = setTimeout(load, 500)
    return () => clearTimeout(t)
  }, [load])

  const live = list.status === 'ok' && list.models.length > 0
  const options = live ? list.models : FALLBACK_MODELS[providerId].map(id => ({ id, label: null }))
  const current = value || provider.defaultModel
  const known = options.some(m => m.id === current)

  // No model chosen yet and the built-in default isn't offered to this key: pick one that is
  useEffect(() => {
    if (!live || value || known) return
    const preferred = [provider.defaultModel, ...FALLBACK_MODELS[providerId]].find(id => list.models.some(m => m.id === id))
    onChange(preferred ?? list.models[0].id)
  }, [live, value, known]) // eslint-disable-line react-hooks/exhaustive-deps

  const status =
    !key                        ? 'Add a key to see the models it can use.' :
    list.status === 'loading'   ? 'Loading the models your key can use…' :
    list.status === 'error'     ? `Couldn't load your model list. ${list.error} Showing common models instead.` :
    live                        ? `${list.models.length} models available to your key.` :
                                  'Showing common models.'

  return (
    <div className="field">
      <span className="label">Model</span>
      <div style={{ display: 'flex', gap: 8 }}>
        {typing ? (
          <input className="input" spellCheck={false} autoFocus value={value ?? ''} placeholder="Exact model name"
            onChange={e => onChange(e.target.value)} aria-label="Model name" />
        ) : (
          <select className="input" value={current} aria-label="Model"
            onChange={e => e.target.value === CUSTOM ? setTyping(true) : onChange(e.target.value)}>
            {!known && (
              <option value={current}>{current}{live ? ' (not available to this key)' : ''}</option>
            )}
            {options.map(m => (
              <option key={m.id} value={m.id}>{m.label && m.label !== m.id ? `${m.label} (${m.id})` : m.id}</option>
            ))}
            <option value={CUSTOM}>Type a model name…</option>
          </select>
        )}
        {typing
          ? <button type="button" className="btn" onClick={() => setTyping(false)}>Use list</button>
          : <button type="button" className="btn" onClick={load} disabled={!key || list.status === 'loading'}>Refresh</button>}
      </div>
      <span className={`tiny ${list.status === 'error' || (live && !known) ? '' : 'faint'}`}
        style={list.status === 'error' || (live && !known) ? { color: 'var(--danger)' } : undefined} role="status">
        {live && !known ? `${current} isn't offered to your key. Pick another model.` : status}
      </span>
    </div>
  )
}

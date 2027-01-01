import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { accessSync, constants, statSync } from 'node:fs'
import { createServer } from 'node:net'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

function usable(file, permission) {
  try {
    accessSync(file, permission)
    return statSync(file).isFile()
  } catch { return false }
}

function ephemeralPort() {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.on('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address()
      probe.close(() => resolve(port))
    })
  })
}

// Drop the child on host exit even when the HTTP server's close hook cannot run.
// Never signal a process that was not started by this instance.
function watchChild(child, exited) {
  const force = () => child.kill('SIGKILL')
  process.once('exit', force)
  const signals = new Map()
  for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    if (process.listenerCount(name)) continue // e.g. Vite handles its own shutdown
    const handler = () => {
      force()
      if (!process.listenerCount(name)) process.kill(process.pid, name)
    }
    signals.set(name, handler)
    process.once(name, handler)
  }
  return new Promise(resolve => {
    child.once('error', exited)
    child.once('close', () => {
      process.off('exit', force)
      for (const [name, handler] of signals) process.off(name, handler)
      exited(new Error('Local inference stopped'))
      resolve()
    })
  })
}

// One caller may cancel while another is still waiting for the same start.
async function waitReady(ready, signal) {
  let cancel
  const aborted = new Promise((_, reject) => {
    cancel = () => reject(signal.reason)
    signal.addEventListener('abort', cancel, { once: true })
  })
  try { return await Promise.race([ready, aborted]) }
  finally { signal.removeEventListener('abort', cancel) }
}

// Only the game service passes these paths. Clients cannot select a host,
// system prompt, schema, model, tool or sampling parameters.
export function localModel({
  dir = join(process.cwd(), '.local/ai'), enabled = process.env.MIST_AI !== 'off',
  binary = process.env.MIST_LLAMA_BIN || join(dir, 'llama-b13791/llama-server'),
  model = process.env.MIST_LLAMA_MODEL || join(dir, 'Qwen3-4B-Q4_K_M.gguf'),
  idle = 90000, startupMs = 23000, timeoutMs = 26000, graceMs = 750,
} = {}) {
  const available = enabled && usable(binary, constants.X_OK) && usable(model, constants.R_OK)
  let current
  let stopping = Promise.resolve()
  let closed = false

  function stop(session) {
    if (!session || current !== session) return stopping
    current = undefined
    clearTimeout(session.timer)
    session.controller.abort(new Error('Local inference stopped'))
    const { child, ended } = session
    if (child) {
      child.ref()
      child.kill('SIGTERM')
      const force = setTimeout(() => child.kill('SIGKILL'), graceMs)
      stopping = ended.finally(() => clearTimeout(force))
    }
    return stopping
  }

  async function boot(session) {
    await stopping
    const signal = AbortSignal.any([session.controller.signal, AbortSignal.timeout(startupMs)])
    signal.throwIfAborted()
    const port = await ephemeralPort()
    signal.throwIfAborted()
    const key = randomBytes(24).toString('hex')
    const base = 'http://127.0.0.1:' + port
    const headers = { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }
    const child = spawn(resolve(binary), [
      '-m', resolve(model), '--host', '127.0.0.1', '--port', String(port), '--api-key', key,
      '--threads', '4', '--parallel', '1', '--ctx-size', '6144', '--no-ui', '--reasoning', 'off', '--log-disable',
    ], { stdio: 'ignore' })
    session.child = child
    session.ended = watchChild(child, error => {
      if (current === session) {
        clearTimeout(session.timer)
        current = undefined
        session.controller.abort(error)
      }
    })
    for (;;) {
      try {
        const check = await fetch(base + '/health', {
          headers, redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(450)]),
        })
        await check.text()
        if (check.ok && !signal.aborted) return { base, headers }
      } catch { /* Listen and load are asynchronous. */ }
      signal.throwIfAborted()
      await delay(100, undefined, { signal }).catch(() => signal.throwIfAborted())
    }
  }

  async function generate({ mode, system, user, schema, signal }) {
    if (!available || closed) throw new Error('Local model disabled or closed')
    signal?.throwIfAborted()
    const session = current ??= { controller: new AbortController(), busy: 0 }
    clearTimeout(session.timer)
    session.child?.ref()
    session.busy++
    const deadline = AbortSignal.any([session.controller.signal, AbortSignal.timeout(timeoutMs), signal].filter(Boolean))
    let completed = false
    try {
      session.ready ??= boot(session)
      const { base, headers } = await waitReady(session.ready, deadline)
      deadline.throwIfAborted()
      const result = await fetch(base + '/v1/chat/completions', {
        method: 'POST', headers, signal: deadline, redirect: 'error',
        body: JSON.stringify({
          model: 'local', stream: false, max_tokens: mode === 'question' ? 80 : 180,
          temperature: 0, seed: 13,
          response_format: { type: 'json_schema', json_schema: { name: mode, strict: true, schema } },
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        }),
      })
      if (!result.ok) {
        await result.body?.cancel()
        throw new Error('Inference returned ' + result.status)
      }
      const data = await result.json()
      const content = data.choices?.[0]?.message?.content
      if (typeof content !== 'string') throw new Error('Missing model response')
      completed = true
      return content
    } finally {
      if (--session.busy === 0 && current === session) {
        if (completed) {
          session.child.unref()
          session.timer = setTimeout(() => stop(session), idle)
          session.timer.unref()
        } else await stop(session)
      }
    }
  }

  function close() {
    closed = true
    return stop(current)
  }
  return { available, generate, close }
}

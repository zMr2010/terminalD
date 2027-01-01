import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { localModel } from '../server/model.js'

const request = { mode: 'question', system: 'judge', user: 'item', schema: { type: 'object' } }
const posix = { skip: process.platform === 'win32', timeout: 10000 }
const alive = pid => {
  try { process.kill(pid, 0); return true } catch { return false }
}
async function until(check) {
  for (let i = 0; i < 150; i++) {
    if (await check()) return
    await delay(20)
  }
  assert.fail('Timed out waiting for the test subprocess')
}

// A tiny executable stands in for llama.cpp. No model, game database or
// download is involved. The only test records are local PIDs and HTTP paths.
async function fixture(t, behavior = 'ok', overrides = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'mist-agent-child-'))
  const binary = join(dir, 'fixture.mjs')
  const model = join(dir, 'weights')
  await writeFile(model, 'GGUF')
  await writeFile(binary, `#!/usr/bin/env node
import { appendFileSync } from 'node:fs'
import { createServer } from 'node:http'
const arg = name => process.argv[process.argv.indexOf(name) + 1]
const save = value => appendFileSync(arg('-m') + '.log', value + '\\n')
const behavior = ${JSON.stringify(behavior)}
if (behavior === 'stubborn') process.on('SIGTERM', () => {})
save(process.pid)
if (behavior === 'crash') process.exit(1)
const server = createServer(async (req, res) => {
  save(req.url)
  if (req.headers.authorization !== 'Bearer ' + arg('--api-key')) return res.writeHead(401).end()
  if (req.url === '/health') {
    if (behavior !== 'boot') res.end('{}')
    return
  }
  if (behavior === 'stubborn') return
  if (behavior === 'redirect') return res.writeHead(302, { Location: '/other' }).end()
  let body = ''
  for await (const chunk of req) body += chunk
  const data = JSON.parse(body)
  if (!data.response_format.json_schema.strict || data.max_tokens !== 80 || data.stream ||
      data.messages[0].role !== 'system' || data.messages[1].content !== 'item') return res.writeHead(400).end()
  res.end(JSON.stringify({ choices: [{ message: { content: '{"answer":true}' } }] }))
})
server.listen(Number(arg('--port')), arg('--host'))
`, { mode: 0o700 })
  const options = { binary, model, enabled: true, startupMs: 3000, timeoutMs: 4000, graceMs: 100, ...overrides }
  const service = localModel(options)
  const logs = async () => (await readFile(model + '.log', 'utf8').catch(() => '')).trim().split('\n').filter(Boolean)
  const pids = async () => (await logs()).filter(line => /^\d+$/.test(line)).map(Number)
  t.after(async () => {
    await service.close()
    for (const pid of await pids()) if (alive(pid)) process.kill(pid, 'SIGKILL')
    await rm(dir, { recursive: true, force: true })
  })
  return { service, options, pids, logs }
}

test('missing or disabled files never start inference', async () => {
  for (const service of [localModel({ enabled: false }), localModel({ enabled: true, binary: process.cwd() })]) {
    assert.equal(service.available, false)
    await assert.rejects(service.generate(request), /disabled/)
    await service.close()
  }
})

test('closing before port allocation cancels startup and prevents future launches', posix, async t => {
  const { service, pids } = await fixture(t)
  const task = service.generate(request)
  const rejected = assert.rejects(task, /stopped/)
  await Promise.all([service.close(), service.close(), rejected])
  await assert.rejects(service.generate(request), /closed/)
  assert.deepEqual(await pids(), [])
})

test('shared boot survives a caller cancellation, reaps on idle and restarts once', posix, async t => {
  const { service, pids } = await fixture(t, 'ok', { idle: 120 })
  const caller = new AbortController()
  const request1 = service.generate({ ...request, signal: caller.signal })
  const request2 = service.generate(request)
  caller.abort()
  await assert.rejects(request1, { name: 'AbortError' })
  assert.equal(await request2, '{"answer":true}')
  assert.equal(await service.generate(request), '{"answer":true}')
  const [first] = await pids()
  assert.deepEqual(await pids(), [first])
  await until(() => !alive(first))
  await service.generate(request)
  const all = await pids()
  assert.equal(all.length, 2)
  assert.notEqual(all[0], all[1])
  await service.close()
  assert.equal(alive(all[1]), false)
})

test('stalled health response respects absolute startup timeout and leaves no subprocess', posix, async t => {
  const { service, pids, logs } = await fixture(t, 'boot', { startupMs: 1300 })
  await assert.rejects(service.generate(request), { name: 'TimeoutError' })
  assert.ok((await logs()).includes('/health'))
  assert.equal(alive((await pids())[0]), false)
})

test('completion timeout force-stops an unresponsive subprocess', posix, async t => {
  const { service, pids, logs } = await fixture(t, 'stubborn', { timeoutMs: 1400 })
  await assert.rejects(service.generate(request), { name: 'TimeoutError' })
  assert.ok((await logs()).includes('/v1/chat/completions'))
  assert.equal(alive((await pids())[0]), false)
})

test('last caller cancelling during startup releases its process', posix, async t => {
  const { service, pids } = await fixture(t, 'boot')
  const controller = new AbortController()
  const pending = service.generate({ ...request, signal: controller.signal })
  await until(async () => (await pids()).length > 0)
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  assert.equal(alive((await pids())[0]), false)
})

test('a startup crash clears shared readiness for a subsequent attempt', posix, async t => {
  const { service, pids } = await fixture(t, 'crash')
  await assert.rejects(service.generate(request), /stopped/)
  await assert.rejects(service.generate(request), /stopped/)
  assert.equal((await pids()).length, 2)
})

test('a completion redirect cannot leave the configured endpoint', posix, async t => {
  const { service, logs } = await fixture(t, 'redirect')
  await assert.rejects(service.generate(request))
  assert.ok(!(await logs()).includes('/other'))
})

for (const termination of ['exit', 'SIGTERM', 'SIGINT', 'SIGHUP']) {
  test('owner ' + termination + ' cannot orphan its model', posix, async t => {
    const { options, pids } = await fixture(t)
    const source = new URL('../server/model.js', import.meta.url).href
    const script = `
      import { localModel } from ${JSON.stringify(source)}
      setInterval(() => {}, 1000)
      const service = localModel(${JSON.stringify(options)})
      await service.generate(${JSON.stringify(request)})
      ${termination === 'exit' ? 'process.exit(0)' : 'process.kill(process.pid, ' + JSON.stringify(termination) + ')'}
    `
    const owner = spawn(process.execPath, ['--input-type=module', '--eval', script], { stdio: 'ignore' })
    t.after(() => owner.kill('SIGKILL'))
    const [code, signal] = await once(owner, 'exit')
    if (termination === 'exit') assert.equal(code, 0)
    else assert.equal(signal, termination)
    const [pid] = await pids()
    assert.ok(pid > 0)
    await until(() => !alive(pid))
  })
}

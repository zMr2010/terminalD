import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { ensureAsset, setupModel } from '../scripts/setup-model.mjs'

const data = Buffer.from('GGUF fixture content')
const asset = {
  file: 'fixture.gguf', url: 'https://example.invalid/fixture', size: data.length,
  sha: createHash('sha256').update(data).digest('hex'),
}
const log = () => {}
async function directory(t) {
  const dir = await mkdtemp(join(tmpdir(), 'mist-agent-setup-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}

test('installer writes one verified download and subsequent runs do not fetch or rewrite it', async t => {
  const dir = await directory(t)
  let calls = 0
  const download = async url => {
    assert.equal(url, asset.url)
    calls++
    return new Response(data)
  }
  const path = await ensureAsset(asset, { dir, download, log })
  assert.deepEqual(await readFile(path), data)
  const before = await stat(path)
  await ensureAsset(asset, { dir, download, log })
  await ensureAsset(asset, { dir, download, offline: true, log })
  assert.equal(calls, 1)
  assert.equal((await stat(path)).mtimeMs, before.mtimeMs)
  assert.deepEqual(await readdir(dir), [asset.file])
})

test('invalid bytes, interrupted downloads and HTTP errors cannot overwrite an existing file', async t => {
  const dir = await directory(t)
  const path = join(dir, asset.file)
  const corrupt = Buffer.alloc(data.length)
  await writeFile(path, corrupt)
  const interrupted = new ReadableStream({ start(ctrl) { ctrl.error(new Error('interrupted')) } })
  const failures = [
    [new Response(corrupt), /SHA-256/],
    [new Response(data.subarray(0, 5)), /Size/],
    [new Response(Buffer.concat([data, data])), /Oversized/],
    [new Response(interrupted), /interrupted/],
    [new Response('missing', { status: 404 }), /404/],
  ]
  for (const [response, expected] of failures) {
    await assert.rejects(ensureAsset(asset, { dir, log, download: () => response }), expected)
    assert.deepEqual(await readFile(path), corrupt)
    assert.deepEqual(await readdir(dir), [asset.file])
  }
  await ensureAsset(asset, { dir, log, download: () => new Response(data) })
  assert.deepEqual(await readFile(path), data)
  const backup = (await readdir(dir)).find(name => name.startsWith(asset.file + '.bad-'))
  assert.deepEqual(await readFile(join(dir, backup)), corrupt)
})

test('unsupported platforms and offline cache misses fail without network or extraction', async t => {
  const dir = await directory(t)
  const opts = { dir, log, env: {}, download: () => assert.fail('Unexpected network request') }
  await assert.rejects(setupModel({ ...opts, platform: 'linux', arch: 'arm64' }), /MIST_LLAMA_BIN/)
  const apple = { ...opts, platform: 'darwin', arch: 'arm64', offline: true }
  await assert.rejects(setupModel(apple), /offline/)
  await writeFile(join(dir, 'llama-b13791.tar.gz'), 'corrupt')
  await assert.rejects(setupModel(apple), /SHA-256/)
  assert.deepEqual(await readdir(dir), ['llama-b13791.tar.gz'])
})

test('custom executable and GGUF are checked, never downloaded or replaced', async t => {
  const dir = await directory(t)
  const model = join(dir, 'custom model.gguf')
  const env = { MIST_LLAMA_BIN: process.execPath, MIST_LLAMA_MODEL: model }
  const opts = { platform: 'linux', dir, env, log, download: () => assert.fail('Unexpected download') }
  await writeFile(model, 'broken')
  await assert.rejects(setupModel(opts), /GGUF/)
  assert.equal(await readFile(model, 'utf8'), 'broken')
  await writeFile(model, data)
  assert.deepEqual(await setupModel(opts), { binary: process.execPath, model })
  assert.deepEqual(await readdir(dir), ['custom model.gguf'])
})

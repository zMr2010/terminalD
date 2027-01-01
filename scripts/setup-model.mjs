// This explicit installer is the only place the local inference path downloads files.
import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { constants, createReadStream, createWriteStream } from 'node:fs'
import { access, lstat, mkdir, mkdtemp, open, readdir, readlink, rename, rm, stat, statfs } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const runtime = 'llama-b13791'
const runtimeHash = 'dfa1798a0c1e5eae68be64db5e606e0bb80b241633962077a086c36a7c2f3ac1'
const archive = {
  file: runtime + '.tar.gz', size: 17968692,
  url: 'https://github.com/ggml-org/llama.cpp/releases/download/b13791/llama-b13791-bin-macos-arm64.tar.gz',
  sha: 'c9f4df19633a383999d9821a9293bfccdfee9f6465f95b92e5dd751756788621',
}
const weights = {
  file: 'Qwen3-4B-Q4_K_M.gguf', size: 2497280256,
  url: 'https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf?download=true',
  sha: '7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5',
}

async function inspect(path) {
  try { return await lstat(path) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

async function sha256(path) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}

// The pinned archive has a single flat directory. Cover every executable,
// library, symlink target, and the executable bit instead of trusting a marker.
async function runtimeDigest(path) {
  if (!(await inspect(path))?.isDirectory()) return ''
  const hash = createHash('sha256')
  for (const name of (await readdir(path)).sort()) {
    const file = join(path, name)
    const info = await lstat(file)
    const entry = info.isSymbolicLink() ? ['link', await readlink(file)]
      : info.isFile() ? ['file', Boolean(info.mode & 0o100), await sha256(file)] : null
    if (!entry) return ''
    hash.update(JSON.stringify([name, ...entry]))
  }
  return hash.digest('hex')
}

async function install(verified, path, log) {
  const backup = (await inspect(path)) && path + '.bad-' + randomUUID()
  if (backup) {
    await rename(path, backup)
    log('Previous installation preserved at ' + backup)
  }
  try { await rename(verified, path) } catch (error) {
    if (backup) await rename(backup, path)
    throw error
  }
}

// Verify in one pass, keeping partial files out of the paths seen by the game.
export async function ensureAsset(asset, { dir, offline, download = fetch, log = console.log }) {
  const path = join(dir, asset.file)
  const info = await inspect(path)
  if (info?.isFile() && info.size === asset.size && await sha256(path) === asset.sha) {
    log('Verified ' + path)
    return path
  }
  if (offline) throw new Error('Missing file or SHA-256 mismatch in offline mode: ' + path)
  const { bavail, bsize } = await statfs(dir)
  if (bavail * bsize < asset.size + 128 * 1024 * 1024) throw new Error('Insufficient space in ' + dir)
  const staged = path + '.part-' + randomUUID()
  log('Downloading ' + asset.file + ' (' + asset.size + ' bytes)')
  try {
    const response = await download(asset.url, { signal: AbortSignal.timeout(90 * 60 * 1000) })
    if (response.status !== 200 || !response.body) {
      await response.body?.cancel()
      throw new Error('Download failed for ' + asset.file + ' (HTTP ' + response.status + ')')
    }
    const hash = createHash('sha256')
    let bytes = 0
    const verify = new Transform({
      transform(chunk, _, cb) {
        bytes += chunk.length
        if (bytes > asset.size) return cb(new Error('Oversized download for ' + asset.file))
        hash.update(chunk)
        cb(null, chunk)
      },
    })
    await pipeline(response.body, verify, createWriteStream(staged, { flags: 'wx', mode: 0o600 }))
    if (bytes !== asset.size || hash.digest('hex') !== asset.sha) {
      throw new Error('Size or SHA-256 mismatch for ' + asset.file)
    }
    await install(staged, path, log)
    log('Verified ' + path)
    return path
  } finally {
    await rm(staged, { force: true })
  }
}

async function ensureRuntime(options) {
  const { dir, log } = options
  const destination = join(dir, runtime)
  const installed = await runtimeDigest(destination) === runtimeHash
  if (!installed || await inspect(join(dir, archive.file))) {
    const file = await ensureAsset(archive, options)
    if (!installed) {
      const stage = await mkdtemp(join(dir, '.unpack-'))
      try {
        await promisify(execFile)('tar', ['-xzf', file, '-C', stage], { timeout: 60000 })
        const extracted = join(stage, runtime)
        if (await runtimeDigest(extracted) !== runtimeHash) throw new Error('Unexpected llama.cpp runtime files')
        await install(extracted, destination, log)
      } finally {
        await rm(stage, { force: true, recursive: true })
      }
    }
  }
  log('Verified ' + destination)
  return join(destination, 'llama-server')
}

async function checkCustom(path, executable) {
  const file = resolve(path)
  if (!(await stat(file)).isFile()) throw new Error('Expected a regular file at ' + file)
  await access(file, executable ? constants.X_OK : constants.R_OK)
  if (!executable) {
    const handle = await open(file)
    try {
      const { buffer } = await handle.read(Buffer.alloc(4), 0, 4, 0)
      if (buffer.toString() !== 'GGUF') throw new Error('Expected a GGUF model at ' + file)
    } finally { await handle.close() }
  }
  return file
}

export async function setupModel({
  dir = join(process.cwd(), '.local/ai'), env = process.env, offline = false, download,
  platform = process.platform, arch = process.arch, log = console.log,
} = {}) {
  if (!env.MIST_LLAMA_BIN && (platform !== 'darwin' || arch !== 'arm64')) {
    throw new Error('Set MIST_LLAMA_BIN to a compatible local llama-server on this platform. See docs/local-model.md.')
  }
  // Validate custom files before making any downloads. Never modify them.
  const binary = env.MIST_LLAMA_BIN && await checkCustom(env.MIST_LLAMA_BIN, true)
  const model = env.MIST_LLAMA_MODEL && await checkCustom(env.MIST_LLAMA_MODEL, false)
  if (!binary || !model) await mkdir(dir, { recursive: true })
  const options = { dir, log, offline, download }
  if (binary) log('Using custom executable ' + binary)
  if (model) log('Using custom GGUF ' + model)
  return { binary: binary || await ensureRuntime(options), model: model || await ensureAsset(weights, options) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  if (args.includes('--help') || args.some(arg => arg !== '--offline')) {
    console.log('npm run model:setup [-- --offline]\nSee docs/local-model.md for custom paths.')
    if (!args.includes('--help')) process.exitCode = 1
  } else {
    try {
      await setupModel({ offline: args.includes('--offline') })
      console.log('Ready. Run npm run model:check to exercise both languages locally.')
    } catch (error) {
      console.error('Model setup failed. ' + error.message)
      process.exitCode = 1
    }
  }
}

// Network access is limited to this explicit installation command.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { speechFiles, speechPaths, speechRevision } from '../server/speech.js'
import { ensureAsset } from './setup-model.mjs'

const execute = promisify(execFile)
const base = 'https://huggingface.co/Systran/faster-whisper-small/resolve/' + speechRevision + '/'
const packages = ['faster-whisper==1.2.1', 'ctranslate2==4.8.2', 'opencc-python-reimplemented==0.1.7']

async function environment({ python, venv }, offline) {
  const options = { timeout: 300000 }
  if (existsSync(python)) {
    const verify = "from importlib.metadata import version; import sys; " +
      "assert all(version(i.split('==')[0]) == i.split('==')[1] for i in sys.argv[1:])"
    try {
      await execute(python, ['-I', '-B', '-c', verify, ...packages], options)
      return
    } catch { /* Finish installing an incomplete environment. */ }
  } else {
    await execute('uv', ['--no-config', 'venv', '--offline', '--no-project', '--no-python-downloads',
      '--python', process.env.MIST_SPEECH_PYTHON || '3.11', venv], options)
  }
  const install = ['--no-config', 'pip', 'install', '--python', python, '--no-python-downloads',
    '--no-build', '--link-mode', 'copy', ...packages]
  try { await execute('uv', [...install, '--offline'], options) }
  catch (error) {
    if (offline) throw error
    await execute('uv', install, options)
  }
}

export async function setupSpeech({ dir, offline = false, download, log = console.log } = {}) {
  const paths = speechPaths(dir)
  await mkdir(paths.model, { recursive: true })
  log('Preparing isolated CPU speech environment')
  await environment(paths, offline)
  for (const [file, size, sha] of speechFiles) {
    await ensureAsset({ file, size, sha, url: base + file + '?download=true' },
      { dir: paths.model, offline, download, log })
  }
  await execute(paths.python, ['-I', '-B', paths.script, paths.model, '--verify'], {
    timeout: 60000, windowsHide: true,
  })
  await writeFile(paths.ready, speechRevision + '\n', { mode: 0o600 })
  log('Speech model verified. Run npm run check:speech to test the local recognizer.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  if (args.includes('--help') || args.some(arg => arg !== '--offline')) {
    console.log('npm run setup:speech [-- --offline]\nSee docs/speech.md for requirements.')
    if (!args.includes('--help')) process.exitCode = 1
  } else {
    try {
      await setupSpeech({ offline: args.includes('--offline') })
    } catch (error) {
      console.error('Speech installation failed. ' + error.message)
      process.exitCode = 1
    }
  }
}

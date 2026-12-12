import { realpath, readFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { resolve, relative, sep } from 'node:path'

export interface PluginManifest {
  id: string
  name: string
  version: string
  apiVersion: '1'
  permissions: string[]
  entry: string
  trusted?: boolean
}

export async function loadPluginManifest(directory: string): Promise<PluginManifest> {
  const root = await realpath(directory)
  const text = await readFile(resolve(root, 'manifest.json'), 'utf8')
  let value: unknown
  try { value = JSON.parse(text) } catch { throw new Error('Plugin manifest is not valid JSON') }
  if (!value || typeof value !== 'object') throw new Error('Invalid plugin manifest')
  const manifest = value as Partial<PluginManifest>
  if (
    typeof manifest.id !== 'string' || !/^[a-zA-Z0-9._-]{1,128}$/.test(manifest.id) ||
    typeof manifest.name !== 'string' || !manifest.name.trim() ||
    typeof manifest.version !== 'string' || !manifest.version.trim() ||
    manifest.apiVersion !== '1'
  ) throw new Error('Invalid plugin manifest')
  if (!manifest.entry || typeof manifest.entry !== 'string' || !/^[a-zA-Z0-9._-]+$/.test(manifest.entry)) throw new Error('Invalid plugin entry')
  if (
    !manifest.permissions || !Array.isArray(manifest.permissions) ||
    !manifest.permissions.every((permission) => typeof permission === 'string' && /^[a-zA-Z0-9._-]{1,128}$/.test(permission)) ||
    new Set(manifest.permissions).size !== manifest.permissions.length
  ) {
    throw new Error('Plugin permissions are required')
  }
  const entry = await realpath(resolve(root, manifest.entry))
  const relativeEntry = relative(root, entry)
  if (!relativeEntry || relativeEntry.startsWith(`..${sep}`) || relativeEntry === '..') throw new Error('Plugin entry must stay inside its directory')
  return manifest as PluginManifest
}

export interface PluginRuntimeContext {
  permissions: ReadonlySet<string>
  registerCommand(name: string, handler: (...args: unknown[]) => unknown): void
}

interface WorkerMessage {
  type: 'ready' | 'result' | 'error' | 'deactivated'
  commands?: string[]
  id?: number
  value?: unknown
  error?: string
}

const workerProgram = `
import { pathToFileURL } from 'node:url'
const pluginPath = process.argv[1]
const granted = new Set(JSON.parse(process.argv[2] || '[]'))
const commands = new Map()
const send = (message) => process.stdout.write(JSON.stringify(message) + '\\n')
const denyNetwork = () => { throw Object.assign(new Error('Network access is disabled for plugins'), { code: 'ERR_ACCESS_DENIED' }) }
globalThis.fetch = denyNetwork
if ('WebSocket' in globalThis) globalThis.WebSocket = class { constructor() { denyNetwork() } }
for (const method of ['log', 'info', 'warn', 'error', 'debug']) console[method] = (...args) => process.stderr.write(args.map(String).join(' ') + '\\n')
const context = {
  permissions: granted,
  registerCommand(name, handler) {
    if (typeof name !== 'string' || !/^[a-zA-Z0-9._-]{1,128}$/.test(name) || typeof handler !== 'function' || commands.has(name)) {
      throw new Error('Invalid or duplicate plugin command')
    }
    commands.set(name, handler)
  },
}
let plugin
try {
  plugin = (await import(pathToFileURL(pluginPath).href)).default
  await plugin?.activate?.(context)
  send({ type: 'ready', commands: [...commands.keys()] })
} catch (error) {
  send({ type: 'error', error: error instanceof Error ? error.message : 'Plugin activation failed' })
  process.exitCode = 1
}
let buffer = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', (chunk) => {
  buffer += chunk
  const lines = buffer.split('\\n')
  buffer = lines.pop() || ''
  for (const line of lines) {
    if (!line) continue
    let message
    try { message = JSON.parse(line) } catch { continue }
    if (message.type === 'deactivate') {
      Promise.resolve(plugin?.deactivate?.()).then(() => {
        send({ type: 'deactivated' })
        process.exit(0)
      }).catch((error) => {
        send({ type: 'error', error: error instanceof Error ? error.message : 'Plugin deactivation failed' })
        process.exit(1)
      })
      continue
    }
    const handler = commands.get(message.command)
    if (!handler) {
      send({ type: 'result', id: message.id, error: 'Unknown plugin command' })
      continue
    }
    Promise.resolve().then(() => handler(...(Array.isArray(message.args) ? message.args : []))).then(
      (value) => send({ type: 'result', id: message.id, value: value === undefined ? null : value }),
      (error) => send({ type: 'result', id: message.id, error: error instanceof Error ? error.message : 'Plugin command failed' }),
    )
  }
})
`

export async function loadPlugin(directory: string, contextPermissions: string[] = []) {
  const root = await realpath(directory)
  const manifest = await loadPluginManifest(root)
  const denied = manifest.permissions.filter((permission) => !contextPermissions.includes(permission))
  if (denied.length) throw new Error(`Plugin permissions not granted: ${denied.join(', ')}`)
  if (Number(process.versions.node.split('.')[0]) < 25) throw new Error('Plugin isolation requires Node.js 25 or newer')

  const entryPath = await realpath(resolve(root, manifest.entry))
  const childEnv: Record<string, string> = {}
  for (const key of ['PATH', 'SystemRoot', 'WINDIR', 'TEMP', 'TMP']) {
    const value = process.env[key]
    if (value) childEnv[key] = value
  }

  const child = spawn(process.execPath, [
    '--permission',
    `--allow-fs-read=${root}`,
    '--max-old-space-size=128',
    '--input-type=module',
    '-e',
    workerProgram,
    entryPath,
    JSON.stringify(contextPermissions),
  ], {
    cwd: root,
    env: childEnv,
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  })

  const commands = new Map<string, (...args: unknown[]) => Promise<unknown>>()
  const pending = new Map<number, { resolve(value: unknown): void; reject(error: Error): void }>()
  let nextId = 0
  let lineBuffer = ''
  let closed = false
  let settledReady = false
  let resolveReady!: () => void
  let rejectReady!: (error: Error) => void
  const ready = new Promise<void>((resolve, reject) => {
    resolveReady = resolve
    rejectReady = reject
  })
  const timeout = setTimeout(() => rejectReady(new Error('Plugin startup timed out')), 5_000)

  const failPending = (error: Error) => {
    if (!settledReady) {
      settledReady = true
      rejectReady(error)
    }
    for (const request of pending.values()) request.reject(error)
    pending.clear()
  }
  child.once('error', (error) => failPending(new Error(`Could not start isolated plugin process: ${error.message}`)))
  child.once('close', (code) => {
    closed = true
    failPending(new Error(`Isolated plugin process exited unexpectedly (${code ?? 'unknown status'})`))
  })
  child.stdin.on('error', (error) => {
    if (!closed) failPending(new Error(`Could not send input to isolated plugin process: ${error.message}`))
  })
  child.stderr.on('data', () => {})
  child.stdout.setEncoding('utf8')
  child.stdout.on('data', (chunk: string) => {
    lineBuffer += chunk
    const lines = lineBuffer.split('\n')
    lineBuffer = lines.pop() ?? ''
    if (lineBuffer.length > 10_000_000) {
      failPending(new Error('Plugin worker response exceeded the size limit'))
      child.kill()
      return
    }
    for (const line of lines) {
      if (!line) continue
      if (line.length > 10_000_000) {
        failPending(new Error('Plugin worker response exceeded the size limit'))
        child.kill()
        return
      }
      let message: WorkerMessage
      try { message = JSON.parse(line) as WorkerMessage } catch {
        failPending(new Error('Plugin worker returned malformed protocol data'))
        child.kill()
        return
      }
      if (message.type === 'ready') {
        if (settledReady) continue
        settledReady = true
        clearTimeout(timeout)
        for (const name of message.commands ?? []) {
          commands.set(name, (...args) => new Promise((resolve, reject) => {
            const id = ++nextId
            const serialized = JSON.stringify({ type: 'call', id, command: name, args })
            if (serialized.length > 1_000_000) {
              reject(new Error('Plugin command input exceeded the size limit'))
              return
            }
            const timer = setTimeout(() => {
              pending.delete(id)
              reject(new Error('Plugin command timed out'))
              child.kill()
            }, 10_000)
            pending.set(id, {
              resolve: (value) => { clearTimeout(timer); resolve(value) },
              reject: (error) => { clearTimeout(timer); reject(error) },
            })
            child.stdin.write(`${serialized}\n`, (error) => {
              if (error) {
                pending.delete(id)
                clearTimeout(timer)
                reject(error)
              }
            })
          }))
        }
        resolveReady()
      } else if (message.type === 'error' && !settledReady) {
        settledReady = true
        clearTimeout(timeout)
        rejectReady(new Error(`Plugin activation failed: ${message.error ?? 'unknown error'}`))
        child.kill()
      } else if (message.type === 'result' && typeof message.id === 'number') {
        const request = pending.get(message.id)
        if (!request) continue
        pending.delete(message.id)
        if (message.error) request.reject(new Error(message.error))
        else request.resolve(message.value)
      }
    }
  })

  try {
    await ready
  } catch (error) {
    clearTimeout(timeout)
    child.kill()
    throw error
  }

  let deactivated = false
  return {
    manifest,
    commands,
    isolation: { processBoundary: true, filesystemReadRoot: root, network: 'denied', subprocesses: 'denied' } as const,
    async deactivate() {
      if (deactivated) return
      deactivated = true
      if (closed) return
      if (child.exitCode === null && child.signalCode === null) child.stdin.write('{"type":"deactivate"}\n')
      await new Promise<void>((resolve) => {
        let finished = false
        let timer: NodeJS.Timeout
        const finish = () => {
          if (finished) return
          finished = true
          clearTimeout(timer)
          resolve()
        }
        child.once('close', finish)
        if (closed) return finish()
        timer = setTimeout(() => {
          child.kill()
          finish()
        }, 2_000)
      })
    },
  }
}

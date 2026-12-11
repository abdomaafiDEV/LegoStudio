import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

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
  const text = await readFile(resolve(directory, 'manifest.json'), 'utf8')
  let value: unknown
  try { value = JSON.parse(text) } catch { throw new Error('Plugin manifest is not valid JSON') }
  const manifest = value as Partial<PluginManifest>
  if (!manifest.id || !manifest.name || !manifest.version || manifest.apiVersion !== '1') throw new Error('Invalid plugin manifest')
  if (!manifest.entry || typeof manifest.entry !== 'string') throw new Error('Plugin entry is required')
  if (!manifest.permissions || !Array.isArray(manifest.permissions)) throw new Error('Plugin permissions are required')
  if (!/^[a-zA-Z0-9._-]+$/.test(manifest.entry)) throw new Error('Invalid plugin entry')
  return manifest as PluginManifest
}

export interface PluginRuntimeContext {
  permissions: ReadonlySet<string>
  registerCommand(name: string, handler: (...args: unknown[]) => unknown): void
}

export async function loadPlugin(directory: string, contextPermissions: string[] = []) {
  const manifest = await loadPluginManifest(directory)
  const denied = manifest.permissions.filter((permission) => !contextPermissions.includes(permission))
  if (denied.length) throw new Error(`Plugin permissions not granted: ${denied.join(', ')}`)
  const commands = new Map<string, (...args: unknown[]) => unknown>()
  const context: PluginRuntimeContext = {
    permissions: new Set(contextPermissions),
    registerCommand(name, handler) { commands.set(name, handler) },
  }
  const moduleUrl = pathToFileURL(resolve(directory, manifest.entry)).href
  const loaded = await import(moduleUrl)
  const plugin = loaded.default as { activate?: (context: PluginRuntimeContext) => void; deactivate?: () => void }
  plugin.activate?.(context)
  return { manifest, commands, deactivate: () => plugin.deactivate?.() }
}

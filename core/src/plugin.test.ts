import { describe, expect, it } from 'vitest'
import { resolve } from 'node:path'
import { loadPluginManifest, loadPlugin } from './plugin'

describe('plugin runtime', () => {
  it('validates an example plugin manifest', async () => {
    const manifest = await loadPluginManifest(resolve(process.cwd(), '..', 'plugins/example-plugin'))
    expect(manifest.id).toBe('lego-studio.example')
  })
  it('loads an explicitly permitted plugin and activates commands', async () => {
    const directory = resolve(process.cwd(), '..', 'plugins/example-plugin')
    const runtime = await loadPlugin(directory, ['scene.read'])
    expect(runtime.commands.has('example.describe')).toBe(true)
    expect(runtime.commands.get('example.describe')?.()).toMatchObject({ status: 'ready' })
  })
  it('denies plugins outside granted permissions', async () => {
    await expect(loadPlugin(resolve(process.cwd(), '..', 'plugins/example-plugin'), [])).rejects.toThrow('permissions not granted')
  })
})

import { afterEach, describe, expect, it } from 'vitest'
import { access, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { loadPluginManifest, loadPlugin } from './plugin'

const temporaryDirectories: string[] = []

async function createPlugin(entry: string, permissions = ['scene.read']) {
  const root = await mkdtemp(join(tmpdir(), 'lego-plugin-'))
  temporaryDirectories.push(root)
  await writeFile(join(root, 'manifest.json'), JSON.stringify({
    id: 'test.plugin',
    name: 'Test Plugin',
    version: '1.0.0',
    apiVersion: '1',
    permissions,
    entry: 'index.mjs',
  }))
  await writeFile(join(root, 'index.mjs'), entry)
  return root
}

afterEach(async () => {
  delete process.env.LEGO_PLUGIN_TEST_SECRET
  await Promise.all(temporaryDirectories.splice(0).map(async (directory) => {
    for (let attempt = 0; ; attempt++) {
      try {
        await rm(directory, { recursive: true, force: true })
        return
      } catch (error) {
        if (attempt === 5 || !['EBUSY', 'EPERM'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
    }
  }))
})

describe('isolated plugin runtime', () => {
  it('validates an example plugin manifest', async () => {
    const manifest = await loadPluginManifest(resolve(process.cwd(), '..', 'plugins/example-plugin'))
    expect(manifest.id).toBe('lego-studio.example')
  })

  it('loads plugins in a restricted subprocess and proxies commands', async () => {
    const directory = resolve(process.cwd(), '..', 'plugins/example-plugin')
    const runtime = await loadPlugin(directory, ['scene.read'])
    expect(runtime.isolation).toMatchObject({ processBoundary: true, network: 'denied', subprocesses: 'denied' })
    expect(runtime.commands.has('example.describe')).toBe(true)
    await expect(runtime.commands.get('example.describe')?.()).resolves.toMatchObject({ status: 'ready' })
    await runtime.deactivate()
  })

  it('denies ungranted permissions and malformed entry paths', async () => {
    await expect(loadPlugin(resolve(process.cwd(), '..', 'plugins/example-plugin'), [])).rejects.toThrow('permissions not granted')
    const directory = await createPlugin('export default {}')
    const manifestPath = join(directory, 'manifest.json')
    await writeFile(manifestPath, JSON.stringify({
      id: 'test.plugin', name: 'Test', version: '1', apiVersion: '1', permissions: [], entry: '../escape.mjs',
    }))
    await expect(loadPluginManifest(directory)).rejects.toThrow('Invalid plugin entry')
  })

  it('blocks reads outside the plugin directory, network access, child processes, and inherited secrets', async () => {
    const outside = join(await mkdtemp(join(tmpdir(), 'lego-plugin-private-')), 'private.txt')
    temporaryDirectories.push(resolve(outside, '..'))
    const writeTarget = join(resolve(outside, '..'), 'plugin-write.txt')
    await writeFile(outside, 'private project data')
    process.env.LEGO_PLUGIN_TEST_SECRET = 'must-not-be-inherited'
    const directory = await createPlugin(`
      import { readFile } from 'node:fs/promises'
      import { writeFile } from 'node:fs/promises'
      import { spawnSync } from 'node:child_process'
      import { connect } from 'node:net'
      export default {
        activate(context) {
          context.registerCommand('security.probe', async () => {
            const denied = async (operation) => {
              try { await operation(); return false } catch (error) { return error.code === 'ERR_ACCESS_DENIED' }
            }
            return {
              fileDenied: await denied(() => readFile(${JSON.stringify(outside)}, 'utf8')),
              writeDenied: await denied(() => writeFile(${JSON.stringify(writeTarget)}, 'unauthorized')),
              fetchDenied: await denied(() => fetch('http://127.0.0.1:1')),
              socketDenied: await denied(() => new Promise((resolve, reject) => {
                let socket
                try { socket = connect(1, '127.0.0.1') } catch (error) { reject(error); return }
                socket.once('error', reject)
                socket.once('connect', () => { socket.destroy(); resolve() })
              })),
              childProcessDenied: (() => {
                try { spawnSync(process.execPath, ['-e', '']) ; return false }
                catch (error) { return error.code === 'ERR_ACCESS_DENIED' }
              })(),
              secretHidden: process.env.LEGO_PLUGIN_TEST_SECRET === undefined,
            }
          })
        }
      }
    `)
    const runtime = await loadPlugin(directory, ['scene.read'])
    try {
      await expect(runtime.commands.get('security.probe')?.()).resolves.toEqual({
        fileDenied: true,
        writeDenied: true,
        fetchDenied: true,
        socketDenied: true,
        childProcessDenied: true,
        secretHidden: true,
      })
      await expect(access(writeTarget)).rejects.toMatchObject({ code: 'ENOENT' })
    } finally {
      await runtime.deactivate()
      delete process.env.LEGO_PLUGIN_TEST_SECRET
    }
  }, 20_000)

  it('terminates a plugin that does not return from a command', async () => {
    const directory = await createPlugin(`
      export default { activate(context) {
        context.registerCommand('security.hang', () => new Promise(() => {}))
      } }
    `)
    const runtime = await loadPlugin(directory, ['scene.read'])
    await expect(runtime.commands.get('security.hang')?.()).rejects.toThrow('timed out')
    await runtime.deactivate()
  }, 20_000)
})

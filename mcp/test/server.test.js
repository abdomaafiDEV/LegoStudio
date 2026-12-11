import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'

test('MCP server handles initialize and project tools', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lego-mcp-'))
  const file = join(dir, 'scene.lego')
  const server = spawn(process.execPath, [join(process.cwd(), 'dist', 'server.js')], { stdio: ['pipe', 'pipe', 'inherit'] })
  const responses = []
  server.stdout.setEncoding('utf8')
  server.stdout.on('data', (chunk) => responses.push(chunk))
  server.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }) + '\n')
  server.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'create_project', arguments: { name: 'MCP Scene', path: file } } }) + '\n')
  server.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/list' }) + '\n')
  await new Promise((resolve) => setTimeout(resolve, 350))
  server.kill()
  const text = responses.join('')
  assert.match(text, /lego-studio-mcp/)
  assert.match(text, /MCP Scene/)
  await rm(dir, { recursive: true, force: true })
})

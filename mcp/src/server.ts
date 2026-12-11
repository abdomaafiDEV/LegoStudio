#!/usr/bin/env node
import { createInterface } from 'node:readline'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { addBrick, createProject, parseProject, serializeProject, validateScene } from '@lego-studio/core'

type Rpc = { jsonrpc: '2.0'; id?: string | number; method: string; params?: Record<string, unknown> }
const tools = [
  { name: 'create_project', description: 'Create a LEGO Studio project', inputSchema: { type: 'object', properties: { name: { type: 'string' }, path: { type: 'string' } }, required: ['name', 'path'] } },
  { name: 'open_project', description: 'Open and inspect a .lego project', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
  { name: 'inspect_scene', description: 'Inspect scenes, bricks, cameras, lights, and validation', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
  { name: 'add_brick', description: 'Add a brick to a project', inputSchema: { type: 'object', properties: { path: { type: 'string' }, name: { type: 'string' }, position: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 }, color: { type: 'string' } }, required: ['path', 'name', 'position'] } },
  { name: 'validate_scene', description: 'Validate project scene references', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
]

async function load(path: string) { return parseProject(await readFile(resolve(path), 'utf8')) }

async function execute(name: string, params: Record<string, unknown> = {}) {
  if (name === 'create_project') {
    const path = String(params.path), project = createProject(String(params.name ?? 'Untitled Scene'))
    await writeFile(resolve(path), serializeProject(project), 'utf8')
    return { ok: true, path: resolve(path), name: project.name }
  }
  if (name === 'open_project') {
    const path = String(params.path), project = await load(path)
    return { ok: true, path: resolve(path), name: project.name, version: project.version, bricks: project.bricks.length }
  }
  if (name === 'inspect_scene') {
    const project = await load(String(params.path))
    return { scenes: project.scenes, bricks: project.bricks, cameras: project.cameras, lights: project.lights, environment: project.environment, validation: validateScene(project) }
  }
  if (name === 'add_brick') {
    const path = String(params.path), project = await load(path)
    const position = params.position as [number, number, number]
    const brick = { id: `brick-${crypto.randomUUID()}`, type: 'brick' as const, name: String(params.name), position, rotation: [0, 0, 0] as [number, number, number], size: [2, 4] as [number, number], color: String(params.color ?? '#e53935') }
    await writeFile(resolve(path), serializeProject(addBrick(project, brick)), 'utf8')
    return { ok: true, brickId: brick.id }
  }
  if (name === 'validate_scene') {
    const project = await load(String(params.path))
    const issues = validateScene(project)
    return { ok: !issues.some((issue) => issue.severity === 'error'), issues }
  }
  throw new Error(`Unknown MCP tool: ${name}`)
}

const rl = createInterface({ input: process.stdin, terminal: false })
rl.on('line', async (line) => {
  if (!line.trim()) return
  let request: Rpc
  try { request = JSON.parse(line) } catch { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n'); return }
  try {
    let result: unknown
    if (request.method === 'initialize') result = { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'lego-studio-mcp', version: '0.1.0-beta.1' } }
    else if (request.method === 'tools/list') result = { tools }
    else if (request.method === 'tools/call') {
      const name = String(request.params?.name ?? '')
      result = await execute(name, (request.params?.arguments as Record<string, unknown>) ?? {})
    } else if (request.method === 'ping') result = {}
    else throw new Error(`Unknown method: ${request.method}`)
    if (request.id !== undefined) process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: request.id, result }) + '\n')
  } catch (error) {
    if (request.id !== undefined) process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: request.id, error: { code: -32000, message: error instanceof Error ? error.message : 'Internal error' } }) + '\n')
  }
})

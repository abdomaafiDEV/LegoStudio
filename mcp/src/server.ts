#!/usr/bin/env node
import { createInterface } from 'node:readline'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { addBrick, removeBrick, moveBrick, setBrickMaterial, createProject, createMinifigureRig, parseProject, serializeProject, validateScene } from '@lego-studio/core'
import { validateAnimation, createClip } from '@lego-studio/core/animation'
import { assistProject, OfflineSceneAdapter, OpenAICompatibleProvider } from '@lego-studio/core/ai'

type Rpc = { jsonrpc: '2.0'; id?: string | number; method: string; params?: Record<string, unknown> }
const tools = [
  { name: 'create_project', description: 'Create a LEGO Studio project', inputSchema: { type: 'object', properties: { name: { type: 'string' }, path: { type: 'string' } }, required: ['name', 'path'] } },
  { name: 'open_project', description: 'Open and inspect a .lego project', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
  { name: 'inspect_scene', description: 'Inspect scenes, bricks, cameras, lights, and validation', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
  { name: 'add_brick', description: 'Add a brick to a project', inputSchema: { type: 'object', properties: { path: { type: 'string' }, name: { type: 'string' }, position: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 }, color: { type: 'string' } }, required: ['path', 'name', 'position'] } },
  { name: 'validate_scene', description: 'Validate project scene references', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
  { name: 'save_project', description: 'Save a project after validation', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
  { name: 'remove_brick', description: 'Remove a brick by ID', inputSchema: { type: 'object', properties: { path: { type: 'string' }, brickId: { type: 'string' } }, required: ['path', 'brickId'] } },
  { name: 'move_object', description: 'Move a brick to a 3D position', inputSchema: { type: 'object', properties: { path: { type: 'string' }, brickId: { type: 'string' }, position: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 } }, required: ['path', 'brickId', 'position'] } },
  { name: 'set_material', description: 'Set a brick color', inputSchema: { type: 'object', properties: { path: { type: 'string' }, brickId: { type: 'string' }, color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' } }, required: ['path', 'brickId', 'color'] } },
  { name: 'create_animation', description: 'Create a reusable animation clip', inputSchema: { type: 'object', properties: { path: { type: 'string' }, name: { type: 'string' }, targetId: { type: 'string' } }, required: ['path', 'name', 'targetId'] } },
  { name: 'validate_animation', description: 'Validate animation tracks and targets', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
  { name: 'ai_assist', description: 'Apply an offline scene suggestion or use the configured OpenAI-compatible provider', inputSchema: { type: 'object', properties: { path: { type: 'string' }, prompt: { type: 'string' } }, required: ['path', 'prompt'] } },
  { name: 'render_video', description: 'Render a real FFmpeg MP4', inputSchema: { type: 'object', properties: { path: { type: 'string' }, output: { type: 'string' }, frames: { type: 'integer', minimum: 1, maximum: 600 } }, required: ['path', 'output'] } },
  { name: 'create_character', description: 'Create a reusable LEGO minifigure rig', inputSchema: { type: 'object', properties: { path: { type: 'string' }, name: { type: 'string' } }, required: ['path', 'name'] } },
  { name: 'set_camera', description: 'Update the active camera position and field of view', inputSchema: { type: 'object', properties: { path: { type: 'string' }, position: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 }, fov: { type: 'number', minimum: 10, maximum: 120 } }, required: ['path'] } },
  { name: 'set_light', description: 'Update light intensity and color', inputSchema: { type: 'object', properties: { path: { type: 'string' }, lightId: { type: 'string' }, intensity: { type: 'number', minimum: 0, maximum: 10 }, color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' } }, required: ['path', 'lightId'] } },
  { name: 'add_keyframe', description: 'Add a position keyframe to an animation clip', inputSchema: { type: 'object', properties: { path: { type: 'string' }, clipId: { type: 'string' }, frame: { type: 'integer', minimum: 0 }, position: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 } }, required: ['path', 'clipId', 'frame', 'position'] } },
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
  if (name === 'save_project') {
    const project = await load(String(params.path))
    await writeFile(resolve(String(params.path)), serializeProject(project), 'utf8')
    return { ok: true, path: resolve(String(params.path)), version: project.version }
  }
  if (name === 'remove_brick') {
    const path = String(params.path), project = await load(path)
    const next = removeBrick(project, String(params.brickId))
    await writeFile(resolve(path), serializeProject(next), 'utf8')
    return { ok: true, brickId: String(params.brickId), bricks: next.bricks.length }
  }
  if (name === 'move_object') {
    const path = String(params.path), project = await load(path)
    const position = params.position as [number, number, number]
    if (!position || position.length !== 3 || !position.every((value) => Number.isFinite(value))) throw new Error('position must contain exactly three finite numbers')
    const next = moveBrick(project, String(params.brickId), position)
    await writeFile(resolve(path), serializeProject(next), 'utf8')
    return { ok: true, brickId: String(params.brickId), position }
  }
  if (name === 'set_material') {
    const path = String(params.path), project = await load(path)
    const color = String(params.color ?? '')
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw new Error('color must be a 6-digit hexadecimal color')
    const next = setBrickMaterial(project, String(params.brickId), color)
    await writeFile(resolve(path), serializeProject(next), 'utf8')
    return { ok: true, brickId: String(params.brickId), color }
  }
  if (name === 'create_animation') {
    const path = String(params.path), project = await load(path)
    const clip = createClip(String(params.name ?? 'New Animation'), String(params.targetId))
    const next = { ...project, animations: [...project.animations, clip], modifiedAt: new Date().toISOString() }
    await writeFile(resolve(path), serializeProject(next), 'utf8')
    return { ok: true, clipId: clip.id, name: clip.name }
  }
  if (name === 'validate_animation') {
    const project = await load(String(params.path))
    const issues = validateAnimation(project)
    return { ok: issues.length === 0, issues }
  }
  if (name === 'create_character') {
    const path = String(params.path), project = await load(path)
    const rig = createMinifigureRig(`rig-${crypto.randomUUID()}`, String(params.name ?? 'LEGO Minifigure'))
    const character = { id: `character-${crypto.randomUUID()}`, name: rig.name, rig, pose: {}, clipIds: [] }
    const next = { ...project, characters: [...project.characters, character], modifiedAt: new Date().toISOString() }
    await writeFile(resolve(path), serializeProject(next), 'utf8')
    return { ok: true, characterId: character.id, rigId: rig.id }
  }
  if (name === 'set_camera') {
    const path = String(params.path), project = await load(path)
    const position = params.position as [number, number, number] | undefined
    if (position && (!position.every(Number.isFinite) || position.length !== 3)) throw new Error('camera position must contain three finite numbers')
    const fov = params.fov === undefined ? undefined : Number(params.fov)
    if (fov !== undefined && (!Number.isFinite(fov) || fov < 10 || fov > 120)) throw new Error('camera FOV must be from 10 to 120')
    const next = { ...project, cameras: project.cameras.map((camera) => camera.active ? { ...camera, ...(position ? { position } : {}), ...(fov !== undefined ? { fov } : {}) } : camera), modifiedAt: new Date().toISOString() }
    await writeFile(resolve(path), serializeProject(next), 'utf8')
    return { ok: true }
  }
  if (name === 'set_light') {
    const path = String(params.path), project = await load(path)
    const lightId = String(params.lightId)
    const intensity = params.intensity === undefined ? undefined : Number(params.intensity)
    const color = params.color === undefined ? undefined : String(params.color)
    if (intensity !== undefined && (!Number.isFinite(intensity) || intensity < 0 || intensity > 10)) throw new Error('light intensity must be from 0 to 10')
    if (color && !/^#[0-9a-fA-F]{6}$/.test(color)) throw new Error('light color must be hexadecimal')
    const next = { ...project, lights: project.lights.map((light) => light.id === lightId ? { ...light, ...(intensity !== undefined ? { intensity } : {}), ...(color ? { color } : {}) } : light), modifiedAt: new Date().toISOString() }
    await writeFile(resolve(path), serializeProject(next), 'utf8')
    return { ok: true, lightId }
  }
  if (name === 'add_keyframe') {
    const path = String(params.path), project = await load(path)
    const clipId = String(params.clipId), frame = Number(params.frame)
    const position = params.position as [number, number, number]
    if (!position.every(Number.isFinite) || position.length !== 3) throw new Error('keyframe position must contain three finite numbers')
    const next = { ...project, animations: project.animations.map((clip) => clip.id === clipId ? { ...clip, tracks: clip.tracks.map((track) => track.property === 'position' ? { ...track, keyframes: [...track.keyframes.filter((keyframe) => keyframe.frame !== frame), { id: `key-${crypto.randomUUID()}`, frame, value: position, interpolation: 'ease-in-out' as const }] } : track) } : clip), modifiedAt: new Date().toISOString() }
    await writeFile(resolve(path), serializeProject(next), 'utf8')
    return { ok: true, clipId, frame }
  }
  if (name === 'ai_assist') {
    const path = String(params.path), project = await load(path)
    const result = await assistProject(String(params.prompt ?? ''), project, getAIProvider())
    await writeFile(resolve(path), serializeProject(result.project), 'utf8')
    return { ok: result.ok, summary: result.summary, path: resolve(path) }
  }
  if (name === 'render_video') {
    const path = String(params.path), output = String(params.output)
    const frames = Number(params.frames ?? 24)
    if (!Number.isInteger(frames) || frames < 1 || frames > 600) throw new Error('frames must be an integer from 1 to 600')
    const cli = resolve(process.cwd(), 'cli/dist/cli.js')
    const result = spawnSync(process.execPath, [cli, 'video', path, `--output=${output}`, `--frames=${frames}`, '--json'], { encoding: 'utf8' })
    if (result.status !== 0) throw new Error(result.stderr || 'Video rendering failed')
    return { ok: true, path: resolve(output), format: 'mp4', frames }
  }
  throw new Error(`Unknown MCP tool: ${name}`)
}

const rl = createInterface({ input: process.stdin, terminal: false })
function getAIProvider() {
  const endpoint = process.env.LEGO_STUDIO_AI_BASE_URL
  const model = process.env.LEGO_STUDIO_AI_MODEL
  if (!endpoint || !model) return new OfflineSceneAdapter()
  return new OpenAICompatibleProvider({
    endpoint,
    model,
    apiKey: process.env.LEGO_STUDIO_AI_API_KEY,
    stream: process.env.LEGO_STUDIO_AI_STREAM === 'true',
  })
}
rl.on('line', async (line) => {
  if (!line.trim()) return
  let request: Rpc
  try { request = JSON.parse(line) } catch { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n'); return }
  try {
    let result: unknown
    if (request.method === 'initialize') result = { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'lego-studio-mcp', version: '0.1.0-beta.3' } }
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

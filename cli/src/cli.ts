#!/usr/bin/env node
import { readFile, writeFile, mkdir, access, mkdtemp, rm } from 'node:fs/promises'
import { constants } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import {
  BRICK_LIBRARY, createMinifigureCharacter, createProject, parseProject, serializeProject,
  addBrick, moveBrick, setBrickMaterial, SCENE_TEMPLATES, validateScene, applySceneTemplate,
} from '@lego-studio/core'
import { createMinifigureWalkCycle, evaluateAnimation, validateAnimation, createClip } from '@lego-studio/core/animation'
import { assistProject, OfflineSceneAdapter, OpenAICompatibleProvider } from '@lego-studio/core/ai'

const args = process.argv.slice(2)
const json = args.includes('--json')
const clean = args.filter((arg) => arg !== '--json')
const [command, subcommand, ...rest] = clean

function out(value: unknown, human: string) {
  process.stdout.write(json ? `${JSON.stringify(value, null, 2)}\n` : `${human}\n`)
}
function fail(message: string, code = 1): never {
  if (json) process.stderr.write(`${JSON.stringify({ ok: false, error: message })}\n`)
  else process.stderr.write(`Error: ${message}\n`)
  process.exit(code)
}

async function exists(path: string) {
  try { await access(path, constants.F_OK); return true } catch { return false }
}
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
async function load(path: string) {
  try { return parseProject(await readFile(resolve(path), 'utf8')) }
  catch (error) { fail(error instanceof Error ? error.message : `Cannot read ${path}`, 2) }
}

async function renderFrames(project: ReturnType<typeof parseProject>, output: string, frameCount: number) {
  await mkdir(resolve(output), { recursive: true })
  const width = project.renderSettings.width > 1280 ? 1280 : project.renderSettings.width
  const height = project.renderSettings.height > 720 ? 720 : project.renderSettings.height
  for (let frame = 0; frame < frameCount; frame++) {
    const pixels = Buffer.alloc(width * height * 3)
    const background = project.environment.background.match(/^#[0-9a-f]{6}$/i) ? project.environment.background : '#17191d'
    const r = parseInt(background.slice(1, 3), 16), g = parseInt(background.slice(3, 5), 16), b = parseInt(background.slice(5, 7), 16)
    for (let i = 0; i < pixels.length; i += 3) { pixels[i] = r; pixels[i + 1] = g; pixels[i + 2] = b }
    project.bricks.forEach((brick, index) => {
      const bx = Math.round(width / 2 + (brick.position[0] + index * 0.02) * width / 24)
      const by = Math.round(height * 0.75 - brick.position[1] * height / 10)
      const bw = Math.max(8, Math.round(brick.size[0] * width / 24))
      const bh = Math.max(6, Math.round(brick.size[1] * height / 18))
      const color = brick.color.match(/^#[0-9a-f]{6}$/i) ? brick.color : '#e53935'
      const cr = parseInt(color.slice(1, 3), 16), cg = parseInt(color.slice(3, 5), 16), cb = parseInt(color.slice(5, 7), 16)
      const left = Math.max(0, Math.floor(bx - bw / 2)), right = Math.min(width, Math.ceil(bx + bw / 2))
      const top = Math.max(0, Math.floor(by - bh)), bottom = Math.min(height, Math.ceil(by))
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const i = (y * width + x) * 3
          pixels[i] = cr; pixels[i + 1] = cg; pixels[i + 2] = cb
        }
      }
    })
    const paintRect = (x: number, y: number, rectWidth: number, rectHeight: number, color: string) => {
      const values = color.match(/^#[0-9a-f]{6}$/i) ? color : '#1976d2'
      const red = parseInt(values.slice(1, 3), 16), green = parseInt(values.slice(3, 5), 16), blue = parseInt(values.slice(5, 7), 16)
      const left = Math.max(0, Math.floor(x - rectWidth / 2)), right = Math.min(width, Math.ceil(x + rectWidth / 2))
      const top = Math.max(0, Math.floor(y - rectHeight / 2)), bottom = Math.min(height, Math.ceil(y + rectHeight / 2))
      for (let py = top; py < bottom; py++) {
        for (let px = left; px < right; px++) {
          const i = (py * width + px) * 3
          pixels[i] = red; pixels[i + 1] = green; pixels[i + 2] = blue
        }
      }
    }
    const paintLine = (x1: number, y1: number, x2: number, y2: number, thickness: number, color: string) => {
      const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1)))
      for (let step = 0; step <= steps; step++) {
        const t = step / steps
        paintRect(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, thickness, thickness, color)
      }
    }
    const paintEllipse = (cx: number, cy: number, rx: number, ry: number, color: string) => {
      const values = color.match(/^#[0-9a-f]{6}$/i) ? color : '#f5c542'
      const red = parseInt(values.slice(1, 3), 16), green = parseInt(values.slice(3, 5), 16), blue = parseInt(values.slice(5, 7), 16)
      const left = Math.max(0, Math.floor(cx - rx)), right = Math.min(width, Math.ceil(cx + rx))
      const top = Math.max(0, Math.floor(cy - ry)), bottom = Math.min(height, Math.ceil(cy + ry))
      for (let py = top; py < bottom; py++) {
        for (let px = left; px < right; px++) {
          const dx = (px - cx) / rx, dy = (py - cy) / ry
          if (dx * dx + dy * dy > 1) continue
          const i = (py * width + px) * 3
          pixels[i] = red; pixels[i + 1] = green; pixels[i + 2] = blue
        }
      }
    }
    const animated = evaluateAnimation(project, frame).values
    const scale = width / 24
    project.characters.forEach((character, characterIndex) => {
      const centerX = width / 2 + (3 + characterIndex * 1.6) * scale
      const floorY = height * 0.75
      const limbRotation = (name: string) => {
        const bone = character.rig.bones.find((item) => item.name === name)
        const value = bone ? animated[bone.id]?.rotation : undefined
        return Array.isArray(value) && typeof value[0] === 'number' ? value[0] : bone?.rotation[0] ?? 0
      }

      paintRect(centerX, floorY - 0.8 * scale, 0.55 * scale, 0.25 * scale, '#1565c0')
      paintRect(centerX, floorY - 1.35 * scale, 0.72 * scale, 0.75 * scale, '#1976d2')
      paintEllipse(centerX, floorY - 2.15 * scale, 0.36 * scale, 0.32 * scale, '#f5c542')
      paintRect(centerX, floorY - 2.49 * scale, 0.25 * scale, 0.08 * scale, '#f5c542')
      paintEllipse(centerX - 0.11 * scale, floorY - 2.14 * scale, 0.035 * scale, 0.045 * scale, '#202329')
      paintEllipse(centerX + 0.11 * scale, floorY - 2.14 * scale, 0.035 * scale, 0.045 * scale, '#202329')

      for (const side of [-1, 1]) {
        const legRotation = limbRotation(side < 0 ? 'Left Leg' : 'Right Leg')
        const hipX = centerX + side * 0.14 * scale
        const hipY = floorY - 0.68 * scale
        const legX = hipX + Math.sin(legRotation) * 0.35 * scale
        const legY = floorY - (0.18 + Math.cos(legRotation) * 0.48) * scale
        paintLine(hipX, hipY, legX, legY, 0.24 * scale, '#1565c0')
        paintRect(legX + 0.04 * scale, legY + 0.07 * scale, 0.3 * scale, 0.16 * scale, '#263238')

        const armRotation = limbRotation(side < 0 ? 'Left Arm' : 'Right Arm')
        const shoulderX = centerX + side * 0.38 * scale
        const shoulderY = floorY - 1.7 * scale
        const handX = shoulderX + side * Math.sin(armRotation) * 0.4 * scale
        const handY = shoulderY + (0.28 + Math.cos(armRotation) * 0.32) * scale
        paintLine(shoulderX, shoulderY, handX, handY, 0.18 * scale, '#1976d2')
        paintEllipse(handX, handY, 0.15 * scale, 0.15 * scale, '#f5c542')
      }
    })
    const ppmHeader = `P6\n${width} ${height}\n255\n`
    await writeFile(resolve(output, `frame-${String(frame).padStart(4, '0')}.ppm`), Buffer.concat([Buffer.from(ppmHeader), pixels]))
  }
  return { path: resolve(output), frames: frameCount, width, height }
}

async function main() {
  if (!command || command === 'help' || command === '--help') {
    out({ commands: ['init', 'open', 'inspect', 'validate', 'export', 'brick', 'bricks', 'project', 'scene', 'character', 'animation', 'render', 'video', 'ai', 'plugin', 'doctor'] },
      'lego-studio commands: init, open, inspect, validate, export, brick add, bricks list/search, project info, scene, character, animation, render, video, ai, plugin, doctor')
    return
  }

  if (command === 'init') {
    const name = subcommand || 'Untitled Scene'
    const file = rest.find((arg) => arg.startsWith('--file='))?.slice(7) || `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.lego`
    if (await exists(file)) fail(`File already exists: ${file}`, 3)
    await writeFile(resolve(file), serializeProject(createProject(name)), 'utf8')
    out({ ok: true, path: resolve(file) }, `Initialized project: ${resolve(file)}`)
    return
  }

  if (command === 'open') {
    const project = await load(subcommand)
    out({ ok: true, name: project.name, bricks: project.bricks.length, path: resolve(subcommand) },
      `Opened ${project.name} (${project.bricks.length} bricks)`)
    return
  }

  if (command === 'inspect' || command === 'project' && subcommand === 'info') {
    const file = command === 'inspect' ? subcommand : rest[0]
    if (!file) fail('A .lego project file is required')
    const project = await load(file)
    out(project, `${project.name}\nVersion: ${project.version}\nBricks: ${project.bricks.length}\nScenes: ${project.scenes.length}\nAnimations: ${project.animations.length}`)
    return
  }

  if (command === 'validate') {
    if (!subcommand) fail('A .lego project file is required')
    try {
      const project = await load(subcommand)
      out({ ok: true, path: resolve(subcommand), bricks: project.bricks.length }, `Valid LEGO project: ${resolve(subcommand)} (${project.bricks.length} bricks)`)
    } catch (error) {
      fail(error instanceof Error ? error.message : 'Validation failed')
    }
    return
  }

  if (command === 'export') {
    if (!subcommand) fail('Usage: lego-studio export scene.lego --format json')
    const project = await load(subcommand)
    const formatArg = rest.find((arg) => arg.startsWith('--format='))?.split('=')[1] || 'json'
    if (formatArg !== 'json') fail(`Unsupported export format: ${formatArg}. Supported format: json`, 4)
    const output = rest.find((arg) => arg.startsWith('--output='))?.slice(9)
    const target = output || subcommand.replace(/\.lego$/i, '.json')
    await mkdir(resolve(target, '..'), { recursive: true }).catch(() => undefined)
    await writeFile(resolve(target), serializeProject(project), 'utf8')
    out({ ok: true, format: 'json', path: resolve(target) }, `Exported JSON: ${resolve(target)}`)
    return
  }

  if (command === 'bricks') {
    if (subcommand === 'list') {
      out(BRICK_LIBRARY.map(({ id, name, type, size, color }) => ({ id, name, type, size, color })),
        BRICK_LIBRARY.map((brick) => `${brick.id}\t${brick.name}\t${brick.size[0]}x${brick.size[1]}`).join('\n'))
      return
    }
    if (subcommand === 'search') {
      const query = rest.join(' ').toLowerCase()
      const matches = BRICK_LIBRARY.filter((brick) => brick.name.toLowerCase().includes(query) || brick.id.includes(query))
      out(matches, matches.map((brick) => `${brick.id}\t${brick.name}`).join('\n') || 'No bricks found')
      return
    }
    fail('Usage: lego-studio bricks list | lego-studio bricks search "2x4"')
  }

  if (command === 'brick' && subcommand === 'add') {
    const file = rest.find((arg) => arg.startsWith('--file='))?.slice(7)
    const brickId = rest.find((arg) => !arg.startsWith('--'))
    if (!file || !brickId) fail('Usage: lego-studio brick add <library-id> --file=project.lego [--x=0 --y=0 --z=0 --color=#e53935]')
    const libraryBrick = BRICK_LIBRARY.find((brick) => brick.id === brickId)
    if (!libraryBrick) fail(`Unknown brick library id: ${brickId}`, 4)
    const readCoordinate = (axis: string, defaultValue = 0) => {
      const value = rest.find((arg) => arg.startsWith(`--${axis}=`))?.slice(axis.length + 3)
      if (value === undefined) return defaultValue
      return value.trim() ? Number(value) : Number.NaN
    }
    const defaultY = libraryBrick.type === 'plate' ? 0.14 : libraryBrick.type === 'tile' ? 0.12 : 0.36
    const x = readCoordinate('x'), y = readCoordinate('y', defaultY), z = readCoordinate('z')
    if (![x, y, z].every(Number.isFinite)) fail('Brick coordinates must be finite numbers', 4)
    const colorArg = rest.find((arg) => arg.startsWith('--color='))?.slice(8)
    const color = colorArg ?? libraryBrick.color
    if (!/^#[0-9a-f]{6}$/i.test(color)) fail('Brick color must be a six-digit hex color such as #e53935', 4)
    const project = await load(file)
    const brick = {
      id: `brick-${randomUUID()}`,
      type: libraryBrick.type,
      name: libraryBrick.name,
      position: [x, y, z] as [number, number, number],
      rotation: [0, 0, 0] as [number, number, number],
      size: libraryBrick.size,
      color,
    }
    const next = addBrick(project, brick)
    await writeFile(resolve(file), serializeProject(next), 'utf8')
    out({ ok: true, brick, path: resolve(file) }, `Added ${brick.name} to ${resolve(file)}`)
    return
  }

  if (command === 'brick') fail('Usage: lego-studio brick add <library-id> --file=project.lego [--x=0 --y=0 --z=0 --color=#e53935]')

  if (command === 'scene') {
    if (subcommand === 'list') {
      const file = rest[0]
      if (!file) fail('Usage: lego-studio scene list project.lego')
      const project = await load(file)
      out(project.scenes, project.scenes.map((scene) => `${scene.id}\t${scene.name}\t${scene.objects.length} objects`).join('\n'))
      return
    }
    if (subcommand === 'create') {
      const file = rest.find((arg) => arg.startsWith('--file='))?.slice(7)
      if (!file) fail('Usage: lego-studio scene create "Name" --file=project.lego')
      const project = await load(file)
      const name = rest.filter((arg) => !arg.startsWith('--'))[0] || 'New Scene'
      const scene = { id: `scene-${project.scenes.length + 1}`, name, objects: [], environment: { background: project.environment.background, fog: project.environment.fog.enabled } }
      const next = { ...project, scenes: [...project.scenes, scene], modifiedAt: new Date().toISOString() }
      await writeFile(resolve(file), serializeProject(next), 'utf8')
      out(scene, `Created scene "${name}" in ${resolve(file)}`)
      return
    }
    if (subcommand === 'inspect') {
      const file = rest[0]
      if (!file) fail('Usage: lego-studio scene inspect project.lego')
      const project = await load(file)
      out(project.scenes, project.scenes.map((scene) => `${scene.id}\t${scene.name}\t${scene.objects.length} objects`).join('\n'))
      return
    }
    if (subcommand === 'validate') {
      const file = rest[0]
      if (!file) fail('Usage: lego-studio scene validate project.lego')
      const project = await load(file)
      const issues = validateScene(project)
      const hasErrors = issues.some((issue) => issue.severity === 'error')
      out({ ok: !hasErrors, issues }, hasErrors ? `Scene validation found ${issues.length} issue(s)` : `Scene valid${issues.length ? ` with ${issues.length} warning(s)` : ''}`)
      if (hasErrors) process.exitCode = 1
      return
    }
    if (subcommand === 'export') {
      const file = rest[0]
      const output = rest.find((arg) => arg.startsWith('--output='))?.slice(9)
      if (!file) fail('Usage: lego-studio scene export project.lego --output=scene.json')
      const project = await load(file)
      const target = output || file.replace(/\.lego$/i, '.scene.json')
      await writeFile(resolve(target), JSON.stringify({ format: 'lego-scene', version: '1.1', name: project.name, scenes: project.scenes, materials: project.materials, lights: project.lights, cameras: project.cameras, environment: project.environment }, null, 2), 'utf8')
      out({ ok: true, path: resolve(target) }, `Exported scene data: ${resolve(target)}`)
      return
    }
    if (subcommand === 'template' && rest[0] === 'list') {
      out(SCENE_TEMPLATES, SCENE_TEMPLATES.map((template) => `${template.id}\t${template.name}`).join('\n'))
      return
    }
    if (subcommand === 'template' && rest[0] === 'apply') {
      const templateId = rest[1]
      const file = rest.find((arg) => arg.startsWith('--file='))?.slice(7)
      if (!templateId || !file) fail('Usage: lego-studio scene template apply <template-id> --file=project.lego')
      const project = await load(file)
      const next = applySceneTemplate(project, templateId)
      await writeFile(resolve(file), serializeProject(next), 'utf8')
      out({ ok: true, templateId, path: resolve(file) }, `Applied template "${templateId}" to ${resolve(file)}`)
      return
    }
    fail('Usage: lego-studio scene list|create|inspect|validate|export|template list')
  }

  if (command === 'scene' && subcommand === 'template') {
    // retained as a separate guard for template operations
  }

  if (command === 'character') {
    if (subcommand === 'list') {
      const file = rest[0]
      if (!file) fail('Usage: lego-studio character list project.lego')
      const project = await load(file)
      out(project.characters, project.characters.map((character) => `${character.id}\t${character.name}\t${character.rig.bones.length} bones`).join('\n'))
      return
    }
    if (subcommand === 'create') {
      const file = rest.find((arg) => arg.startsWith('--file='))?.slice(7)
      if (!file) fail('Usage: lego-studio character create --file=project.lego --name="Minifigure"')
      const project = await load(file)
      const name = rest.find((arg) => arg.startsWith('--name='))?.slice(7) || `Minifigure ${project.characters.length + 1}`
      const character = createMinifigureCharacter(`character-${randomUUID()}`, name)
      const walkCycle = createMinifigureWalkCycle(character, project.animationSettings.fps, project.animationSettings.durationFrames)
      character.clipIds = [walkCycle.id]
      const next = {
        ...project,
        characters: [...project.characters, character],
        animations: [...project.animations, walkCycle],
        modifiedAt: new Date().toISOString(),
      }
      await writeFile(resolve(file), serializeProject(next), 'utf8')
      out({ ok: true, character, animation: walkCycle, path: resolve(file) }, `Created ${name} with a looping walk cycle in ${resolve(file)}`)
      return
    }
    fail('Usage: lego-studio character list project.lego | character create --file=project.lego [--name="Minifigure"]')
  }

  if (command === 'animation') {
    if (subcommand === 'list') {
      const file = rest[0]
      if (!file) fail('Usage: lego-studio animation list project.lego')
      const project = await load(file)
      out(project.animations, project.animations.map((clip) => `${clip.id}\t${clip.name}\t${clip.durationFrames} frames\t${clip.fps} fps`).join('\n'))
      return
    }
    if (subcommand === 'inspect') {
      const file = rest[0]
      if (!file) fail('Usage: lego-studio animation inspect project.lego')
      const project = await load(file)
      out(project.animations, project.animations.map((clip) => `${clip.name}: ${clip.tracks.length} tracks, ${clip.durationFrames} frames`).join('\n'))
      return
    }
    if (subcommand === 'create') {
      const file = rest.find((arg) => arg.startsWith('--file='))?.slice(7)
      const name = rest.find((arg) => arg.startsWith('--name='))?.slice(7) || 'New Animation'
      const target = rest.find((arg) => arg.startsWith('--target='))?.slice(9) || 'scene'
      if (!file) fail('Usage: lego-studio animation create --file=project.lego --name=Walk --target=object')
      const project = await load(file)
      const clip = createClip(name, target)
      const next = { ...project, animations: [...project.animations, clip], modifiedAt: new Date().toISOString() }
      await writeFile(resolve(file), serializeProject(next), 'utf8')
      out(clip, `Created animation "${name}" in ${resolve(file)}`)
      return
    }
    if (subcommand === 'validate') {
      const file = rest[0]
      if (!file) fail('Usage: lego-studio animation validate project.lego')
      const project = await load(file)
      const issues = validateAnimation(project)
      out({ ok: issues.length === 0, issues }, issues.length ? issues.join('\n') : 'Animation data valid')
      if (issues.length) process.exitCode = 1
      return
    }
    if (subcommand === 'export') {
      const file = rest[0]
      const output = rest.find((arg) => arg.startsWith('--output='))?.slice(9)
      if (!file) fail('Usage: lego-studio animation export project.lego --output=animations.json')
      const project = await load(file)
      const target = output || file.replace(/\.lego$/i, '.animations.json')
      await writeFile(resolve(target), JSON.stringify({ format: 'lego-animation', version: '1.2', animations: project.animations, characters: project.characters, sequences: project.sequences, settings: project.animationSettings }, null, 2), 'utf8')
      out({ ok: true, path: resolve(target) }, `Exported animations: ${resolve(target)}`)
      return
    }
    if (subcommand === 'render-preview') {
      const file = rest[0]
      const frameArg = rest.find((arg) => arg.startsWith('--frame='))?.slice(8)
      if (!file) fail('Usage: lego-studio animation render-preview project.lego --frame=24')
      const project = await load(file)
      const state = evaluateAnimation(project, Number(frameArg ?? 0))
      out(state, `Frame ${state.frame} at ${state.time.toFixed(3)} seconds`)
      return
    }
    fail('Usage: lego-studio animation list|inspect|create|validate|export|render-preview')
  }

  if (command === 'render') {
    const file = subcommand
    if (!file) fail('Usage: lego-studio render project.lego --output=frames --frames=24')
    const project = await load(file)
    const output = rest.find((arg) => arg.startsWith('--output='))?.slice(9) || 'render'
    const frameCount = Number(rest.find((arg) => arg.startsWith('--frames='))?.slice(9) || 24)
    if (!Number.isInteger(frameCount) || frameCount < 1 || frameCount > 600) fail('Frames must be an integer between 1 and 600', 4)
    const result = await renderFrames(project, output, frameCount)
    out({ ok: true, ...result }, `Rendered ${frameCount} frame(s) to ${resolve(output)} (PPM)`)
    return
  }

  if (command === 'video') {
    const file = subcommand
    if (!file) fail('Usage: lego-studio video scene.lego --output=scene.mp4 [--audio=music.wav]')
    const project = await load(file)
    const output = rest.find((arg) => arg.startsWith('--output='))?.slice(9) || 'scene.mp4'
    const frames = rest.find((arg) => arg.startsWith('--frames='))?.slice(9) || '24'
    const frameCount = Number(frames)
    if (!Number.isInteger(frameCount) || frameCount < 1 || frameCount > 600) fail('Frames must be an integer between 1 and 600', 4)
    const temp = await mkdtemp(join(tmpdir(), 'lego-studio-render-'))
    try {
      await renderFrames(project, temp, frameCount)
      const fps = project.animationSettings.fps
      const target = resolve(output)
      const ffmpegArgs = ['-y', '-framerate', String(fps), '-i', resolve(temp, 'frame-%04d.ppm'), '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', target]
      const audio = rest.find((arg) => arg.startsWith('--audio='))?.slice(8)
      if (audio) ffmpegArgs.splice(-2, 0, '-i', resolve(audio), '-shortest', '-c:a', 'aac')
      const ffmpeg = spawnSync('ffmpeg', ffmpegArgs, { encoding: 'utf8' })
      if (ffmpeg.status !== 0) throw new Error(ffmpeg.stderr || 'FFmpeg failed')
      out({ ok: true, path: target, format: 'mp4', audio: Boolean(audio) }, `Exported MP4: ${target}`)
    } finally {
      await rm(temp, { recursive: true, force: true })
    }
    return
  }

  if (command === 'ai') {
    if (subcommand === 'assist') {
      const file = rest.find((arg) => arg.startsWith('--file='))?.slice(7)
      const prompt = rest.filter((arg) => !arg.startsWith('--')).join(' ')
      if (!file || !prompt) fail('Usage: lego-studio ai assist "Create a sunset medieval village" --file=project.lego')
      const project = await load(file)
      const result = await assistProject(prompt, project, getAIProvider())
      await writeFile(resolve(file), serializeProject(result.project), 'utf8')
      out({ ok: result.ok, summary: result.summary, path: resolve(file) }, `${result.summary}\nSaved: ${resolve(file)}`)
      return
    }
    if (subcommand === 'status') {
      const remoteConfigured = Boolean(process.env.LEGO_STUDIO_AI_BASE_URL && process.env.LEGO_STUDIO_AI_MODEL)
      out({
        provider: remoteConfigured ? 'openai-compatible' : 'offline-scenes',
        configured: true,
        remoteConfigured,
        apiKeyConfigured: Boolean(process.env.LEGO_STUDIO_AI_API_KEY),
        remoteRequired: false,
      }, remoteConfigured ? 'Remote AI provider configured; offline assistance remains available' : 'Offline Scene Templates: available (remote provider not configured)')
      return
    }
    fail('Usage: lego-studio ai assist "prompt" --file=project.lego | lego-studio ai status')
  }

  if (command === 'plugin') {
    if (subcommand === 'list') {
      out([{ id: 'lego-studio.example', name: 'Example Scene Tools', version: '0.1.0', apiVersion: '1', permissions: ['scene.read'] }],
        'lego-studio.example\tExample Scene Tools\t0.1.0')
      return
    }
    fail('Usage: lego-studio plugin list')
  }

  if (command === 'doctor') {
    const checks = [
      { name: 'Node.js', ok: typeof process.versions.node === 'string', detail: process.versions.node },
      { name: 'Core format', ok: true, detail: 'lego 1.0' },
      { name: 'Working directory', ok: await exists(process.cwd()), detail: resolve('.') },
    ]
    out({ ok: checks.every((check) => check.ok), checks },
      checks.map((check) => `${check.ok ? 'OK' : 'FAIL'} ${check.name}: ${check.detail}`).join('\n'))
    return
  }

  fail(`Unknown command: ${command}`, 64)
}

main().catch((error) => fail(error instanceof Error ? error.message : 'Unexpected CLI error'))

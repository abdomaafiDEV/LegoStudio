import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const cli = join(process.cwd(), 'dist', 'cli.js')
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' })

test('CLI initializes and validates a shared .lego project', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lego-studio-'))
  const file = join(dir, 'test.lego')
  const init = run('init', 'Compatibility', '--file=' + file)
  assert.equal(init.status, 0)
  const validate = run('validate', file, '--json')
  assert.equal(validate.status, 0)
  const result = JSON.parse(validate.stdout)
  assert.equal(result.ok, true)
  await rm(dir, { recursive: true, force: true })
})

test('CLI rejects invalid JSON safely', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lego-invalid-'))
  const file = join(dir, 'bad.lego')
  const { writeFile } = await import('node:fs/promises')
  await writeFile(file, '{bad')
  const result = run('validate', file, '--json')
  assert.equal(result.status, 2)
  assert.match(result.stderr, /not valid JSON/)
  await rm(dir, { recursive: true, force: true })
})

test('CLI exports a project and lists bricks', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lego-export-'))
  const file = join(dir, 'test.lego')
  assert.equal(run('init', 'Export Test', '--file=' + file).status, 0)
  const exported = join(dir, 'test.json')
  assert.equal(run('export', file, '--format=json', '--output=' + exported).status, 0)
  const data = JSON.parse(await readFile(exported, 'utf8'))
  assert.equal(data.format, 'lego')
  const bricks = run('bricks', 'list', '--json')
  assert.equal(bricks.status, 0)
  assert.ok(JSON.parse(bricks.stdout).length >= 6)
  await rm(dir, { recursive: true, force: true })
})

test('CLI scene templates and validation work headlessly', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lego-scenes-'))
  const file = join(dir, 'scene.lego')
  assert.equal(run('init', 'Scene Test', '--file=' + file).status, 0)
  const templateList = run('scene', 'template', 'list', '--json')
  assert.equal(templateList.status, 0)
  assert.ok(JSON.parse(templateList.stdout).length >= 10)
  const apply = run('scene', 'template', 'apply', 'medieval-village', '--file=' + file, '--json')
  assert.equal(apply.status, 0)
  const validation = run('scene', 'validate', file, '--json')
  assert.equal(validation.status, 0)
  assert.equal(JSON.parse(validation.stdout).ok, true)
  await rm(dir, { recursive: true, force: true })
})

test('CLI creates and evaluates animation data', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lego-animation-'))
  const file = join(dir, 'animation.lego')
  assert.equal(run('init', 'Animation Test', '--file=' + file).status, 0)
  const create = run('animation', 'create', '--file=' + file, '--name=Walk', '--target=character-1', '--json')
  assert.equal(create.status, 0)
  const inspect = run('animation', 'inspect', file, '--json')
  assert.equal(inspect.status, 0)
  assert.equal(JSON.parse(inspect.stdout).length, 1)
  const preview = run('animation', 'render-preview', file, '--frame=12', '--json')
  assert.equal(preview.status, 0)
  assert.equal(JSON.parse(preview.stdout).frame, 12)
  await rm(dir, { recursive: true, force: true })
})

test('CLI creates a shared minifigure rig and looping walk cycle in the .lego project', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lego-character-'))
  const file = join(dir, 'character.lego')
  assert.equal(run('init', 'Character Test', '--file=' + file).status, 0)
  const brickAdded = run('brick', 'add', 'brick-2x4', '--file=' + file, '--x=1', '--z=-2', '--color=#abcdef', '--json')
  assert.equal(brickAdded.status, 0, brickAdded.stderr)
  assert.deepEqual(JSON.parse(brickAdded.stdout).brick.position, [1, 0.36, -2])
  assert.equal(JSON.parse(brickAdded.stdout).brick.color, '#abcdef')
  const invalidBrick = run('brick', 'add', 'brick-2x4', '--file=' + file, '--x=NaN', '--json')
  assert.equal(invalidBrick.status, 4)

  const created = run('character', 'create', '--file=' + file, '--name=CLI Builder', '--json')
  assert.equal(created.status, 0, created.stderr)
  const creation = JSON.parse(created.stdout)
  assert.equal(creation.ok, true)
  assert.equal(creation.character.name, 'CLI Builder')
  assert.equal(creation.character.rig.bones.length, 9)
  assert.equal(creation.animation.loop, true)
  assert.equal(creation.animation.tracks.length, 4)
  assert.ok(creation.animation.tracks.every((track) => track.keyframes.length === 21))

  const inspected = JSON.parse(run('inspect', file, '--json').stdout)
  assert.equal(inspected.bricks.length, 1)
  assert.deepEqual(inspected.characters, [creation.character])
  assert.deepEqual(inspected.animations, [creation.animation])
  const previewResult = run('animation', 'render-preview', file, '--frame=6', '--json')
  assert.equal(previewResult.status, 0, previewResult.stderr)
  const preview = JSON.parse(previewResult.stdout)
  const leftLeg = creation.character.rig.bones.find((bone) => bone.name === 'Left Leg')
  assert.deepEqual(preview.values[leftLeg.id].rotation, [0.45, 0, 0])
  assert.equal(run('character', 'list', file, '--json').status, 0)
  assert.equal(run('validate', file, '--json').status, 0)
  await rm(dir, { recursive: true, force: true })
})

test('CLI renders a real MP4 frame sequence', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lego-video-'))
  const file = join(dir, 'video.lego')
  const output = join(dir, 'scene.mp4')
  assert.equal(run('init', 'Video Test', '--file=' + file).status, 0)
  assert.equal(run('brick', 'add', 'brick-2x4', '--file=' + file).status, 0)
  assert.equal(run('character', 'create', '--file=' + file, '--name=Video Builder').status, 0)
  const tempRoot = tmpdir()
  const tempBefore = new Set((await readdir(tempRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && entry.name.startsWith('lego-studio-render-'))
    .map((entry) => entry.name))
  const result = run('video', file, '--output=' + output, '--frames=6', '--json')
  assert.equal(result.status, 0, result.stderr)
  const tempAfter = (await readdir(tempRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && entry.name.startsWith('lego-studio-render-'))
    .map((entry) => entry.name)
  assert.ok(tempAfter.every((name) => tempBefore.has(name)), 'video export should remove its temporary frame directory')
  assert.equal(JSON.parse(result.stdout).format, 'mp4')
  const probe = spawnSync('ffprobe', [
    '-v', 'error',
    '-count_frames',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=codec_name,pix_fmt,width,height,nb_read_frames',
    '-show_entries', 'format=format_name,duration',
    '-of', 'json',
    output,
  ], { encoding: 'utf8' })
  assert.equal(probe.status, 0, probe.stderr)
  const media = JSON.parse(probe.stdout)
  assert.equal(media.streams[0].codec_name, 'h264')
  assert.equal(media.streams[0].pix_fmt, 'yuv420p')
  assert.equal(media.streams[0].nb_read_frames, '6')
  assert.equal(media.streams[0].width % 2, 0)
  assert.equal(media.streams[0].height % 2, 0)
  assert.ok(media.format.format_name.split(',').includes('mp4'))
  assert.ok(Number(media.format.duration) > 0)
  const frames = spawnSync('ffmpeg', ['-v', 'error', '-i', output, '-f', 'framemd5', '-'], { encoding: 'utf8' })
  assert.equal(frames.status, 0, frames.stderr)
  const frameHashes = frames.stdout.split(/\r?\n/).filter((line) => line && !line.startsWith('#')).map((line) => line.split(',').at(-1).trim())
  assert.equal(frameHashes.length, 6)
  assert.ok(new Set(frameHashes).size > 1, 'animated character should produce distinct video frames')
  const frameDir = join(dir, 'frames')
  assert.equal(run('render', file, '--output=' + frameDir, '--frames=1', '--json').status, 0)
  const ppm = await readFile(join(frameDir, 'frame-0000.ppm'))
  const headerEnd = ppm.indexOf(Buffer.from('\n255\n')) + 5
  const brickPixel = headerEnd + (450 * 1280 + 640) * 3
  assert.deepEqual([...ppm.subarray(brickPixel, brickPixel + 3)], [0xe5, 0x39, 0x35])
  await rm(dir, { recursive: true, force: true })
})

test('CLI offline AI assistance updates a real project', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lego-ai-'))
  const file = join(dir, 'ai.lego')
  assert.equal(run('init', 'AI Test', '--file=' + file).status, 0)
  const result = run('ai', 'assist', 'Create a sunset medieval village with a close camera', '--file=' + file, '--json')
  assert.equal(result.status, 0)
  assert.equal(JSON.parse(result.stdout).ok, true)
  await rm(dir, { recursive: true, force: true })
})

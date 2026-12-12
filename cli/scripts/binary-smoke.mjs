import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'

const binary = resolve(process.argv[2] ?? '')
if (!process.argv[2]) throw new Error('Pass the standalone lego-studio binary path')
const directory = await mkdtemp(join(tmpdir(), 'lego-studio-binary-'))

function run(...args) {
  const result = spawnSync(binary, args, { encoding: 'utf8' })
  if (result.error) throw result.error
  return result
}

try {
  const projectPath = join(directory, 'smoke.lego')
  assert.equal(run('init', 'Standalone Smoke Test', `--file=${projectPath}`, '--json').status, 0)
  const project = JSON.parse(await readFile(projectPath, 'utf8'))
  assert.equal(project.name, 'Standalone Smoke Test')

  const validation = run('validate', projectPath, '--json')
  assert.equal(validation.status, 0, validation.stderr)
  assert.equal(JSON.parse(validation.stdout).ok, true)

  const info = run('project', 'info', projectPath, '--json')
  assert.equal(info.status, 0, info.stderr)
  assert.equal(JSON.parse(info.stdout).name, 'Standalone Smoke Test')

  const bricks = run('bricks', 'search', '2x4', '--json')
  assert.equal(bricks.status, 0, bricks.stderr)
  assert.ok(JSON.parse(bricks.stdout).some((brick) => brick.id === 'brick-2x4'))

  const invalidPath = join(directory, 'invalid.lego')
  await writeFile(invalidPath, '{"format":"invalid"}', 'utf8')
  const invalid = run('validate', invalidPath, '--json')
  assert.equal(invalid.status, 2)
  assert.match(invalid.stderr, /Invalid project format/)
} finally {
  await rm(directory, { recursive: true, force: true })
}

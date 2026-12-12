import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'

const root = resolve(process.argv[2] ?? '')
if (!process.argv[2]) throw new Error('Pass the downloaded release artifacts directory')
const expectedCount = Number(process.argv[3] ?? 5)
assert.ok(Number.isInteger(expectedCount) && expectedCount >= 1 && expectedCount <= 5, 'Expected checksum count must be between 1 and 5')

async function findChecksums(directory) {
  const found = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) found.push(...await findChecksums(path))
    else if (entry.isFile() && entry.name.endsWith('.sha256')) found.push(path)
  }
  return found
}

const checksums = await findChecksums(root)
assert.equal(checksums.length, expectedCount, `Expected ${expectedCount} standalone CLI checksums, found ${checksums.length}`)

for (const checksumPath of checksums) {
  const text = await readFile(checksumPath, 'utf8')
  const match = text.trim().match(/^([a-f\d]{64})\s+(.+)$/i)
  assert.ok(match, `Invalid checksum file: ${basename(checksumPath)}`)
  const artifactPath = join(dirname(checksumPath), basename(match[2]))
  const actual = createHash('sha256').update(await readFile(artifactPath)).digest('hex')
  assert.equal(actual, match[1].toLowerCase(), `Checksum mismatch: ${basename(artifactPath)}`)
}

console.log(`Verified ${checksums.length} standalone CLI SHA-256 checksums`)

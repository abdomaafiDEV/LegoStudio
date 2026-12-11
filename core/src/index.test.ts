import { describe, expect, it } from 'vitest'
import { addBrick, applySceneTemplate, createProject, moveBrick, parseProject, serializeProject, setBrickMaterial, validateProject, validateScene } from './index'

const brick = {
  id: 'brick-1', type: 'brick' as const, name: 'Brick 2 × 4',
  position: [2, 0.36, -1] as [number, number, number],
  rotation: [0, 0, 0] as [number, number, number],
  size: [2, 4] as [number, number], color: '#e53935',
  material: { roughness: 0.32, metalness: 0.04 },
}

describe('shared LEGO core', () => {
  it('round-trips a project with scenes and animation data', () => {
    const project = { ...createProject('Compatibility'), bricks: [brick], animations: [{ id: 'clip-1', name: 'Walk', fps: 24, durationFrames: 48, loop: false, tracks: [], keyframes: [{ id: 'key-1', objectId: brick.id, frame: 0, position: brick.position, rotation: brick.rotation }] }] }
    expect(parseProject(serializeProject(project))).toEqual(project)
  })
  it('adds, moves, and recolors bricks immutably', () => {
    const initial = createProject()
    const added = addBrick(initial, brick)
    expect(initial.bricks).toHaveLength(0)
    expect(moveBrick(added, brick.id, [4, 0.36, 3]).bricks[0].position).toEqual([4, 0.36, 3])
    expect(setBrickMaterial(added, brick.id, '#123456').bricks[0].color).toBe('#123456')
  })
  it('rejects invalid transforms and formats safely', () => {
    expect(() => validateProject({ ...createProject(), bricks: [{ ...brick, position: ['bad', 0, 1] }] })).toThrow('invalid position')
    expect(() => parseProject('{"format":"lego"')).toThrow('not valid JSON')
  })
  it('migrates legacy 1.0 projects without discarding data', () => {
    const legacy = { ...createProject('Legacy'), version: '1.0', bricks: [brick] }
    const migrated = validateProject(legacy)
    expect(migrated.version).toBe('1.2')
    expect(migrated.bricks).toEqual([brick])
    expect(migrated.collections.length).toBeGreaterThan(0)
  })
  it('validates broken relationships and applies templates', () => {
    const project = { ...createProject('Validation'), bricks: [{ ...brick, parentId: 'missing-parent', collectionId: 'missing-collection' }], scenes: [{ id: 'scene-main', name: 'Main', objects: ['missing-object'], environment: { background: '#000', fog: false } }] }
    const issues = validateScene(project)
    expect(issues.some((issue) => issue.code === 'BROKEN_PARENT')).toBe(true)
    expect(issues.some((issue) => issue.code === 'INVALID_OBJECT_REFERENCE')).toBe(true)
    expect(applySceneTemplate(project, 'medieval-village').templateId).toBe('medieval-village')
  })
})

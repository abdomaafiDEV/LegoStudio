import { describe, expect, it } from 'vitest'
import { createMinifigureWalkCycle, easeMode, evaluateAnimation, evaluateTrack, normalizeFrame } from './animation'
import { createProject, createMinifigureCharacter, createMinifigureRig, parseProject, serializeProject } from './index'
import { assistProject, OfflineSceneAdapter } from './ai'

describe('shared animation engine', () => {
  it('evaluates deterministic interpolation', () => {
    const track = { id: 'track', targetId: 'brick-1', targetType: 'object' as const, property: 'position' as const, enabled: true, keyframes: [
      { id: 'a', frame: 0, value: [0, 0, 0] as [number, number, number], interpolation: 'linear' as const },
      { id: 'b', frame: 10, value: [10, 0, 0] as [number, number, number], interpolation: 'linear' as const },
    ] }
    expect(evaluateTrack(track, 5)).toEqual([5, 0, 0])
  })
  it('uses easing and frame normalization deterministically', () => {
    expect(easeMode('ease-in', 0.5)).toBe(0.25)
    expect(normalizeFrame(125, 120, { loop: true, reverse: false })).toBe(4)
    expect(normalizeFrame(125, 120, { loop: false, reverse: false })).toBe(120)
  })
  it('evaluates project tracks and constructs a minifigure rig', () => {
    const rig = createMinifigureRig()
    expect(rig.bones.map((bone) => bone.id)).toContain('left-arm')
    expect(rig.bones.find((bone) => bone.id === 'head')?.parentId).toBe('torso')
    const project = { ...createProject('Animation'), animations: [{ id: 'clip', name: 'Move', fps: 24, durationFrames: 24, loop: false, keyframes: [], tracks: [{ id: 'track', targetId: 'brick-1', targetType: 'object' as const, property: 'position' as const, enabled: true, keyframes: [{ id: 'k', frame: 12, value: [2, 1, 0] as [number, number, number], interpolation: 'ease-in-out' as const }] }] }] }
    expect(evaluateAnimation(project, 12).values['brick-1'].position).toEqual([2, 1, 0])
  })
  it('creates uniquely targetable minifigures with an animated looping walk cycle', () => {
    const first = createMinifigureCharacter('minifigure-one', 'Builder One')
    const second = createMinifigureCharacter('minifigure-two', 'Builder Two')
    const clip = createMinifigureWalkCycle(first, 24, 120)
    const leftLeg = first.rig.bones.find((bone) => bone.name === 'Left Leg')
    const track = clip.tracks.find((item) => item.targetId === leftLeg?.id)
    const firstBoneIds = new Set(first.rig.bones.map((bone) => bone.id))
    expect(firstBoneIds).not.toEqual(new Set(second.rig.bones.map((bone) => bone.id)))
    expect(first.rig.bones.every((bone) => !bone.parentId || firstBoneIds.has(bone.parentId))).toBe(true)
    expect(clip.loop).toBe(true)
    expect(clip.durationFrames).toBe(120)
    expect(track?.keyframes).toHaveLength(21)
    expect(evaluateTrack(track!, 6)).toEqual([0.45, 0, 0])
    expect(evaluateTrack(track!, 12)).toEqual([0, 0, 0])
    first.clipIds = [clip.id]
    const project = createProject('Minifigure Round Trip')
    project.characters.push(first)
    project.animations.push(clip)
    const reopened = parseProject(serializeProject(project))
    expect(reopened.characters).toEqual([first])
    expect(reopened.animations).toEqual([clip])
  })
  it('provides provider-independent offline AI assistance', async () => {
    const project = createProject('AI')
    const result = await assistProject('Create a sunset medieval village with a close camera and walk animation', project, new OfflineSceneAdapter())
    expect(result.ok).toBe(true)
    expect(result.project.templateId).toBe('medieval-village')
    expect(result.project.environment.background).toBe('#7a3d32')
    expect(result.project.sequences.length).toBeGreaterThan(0)
  })
})

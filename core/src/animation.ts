import type { AnimationClip, AnimationKeyframe, AnimationProperty, AnimationTrack, CharacterAsset, LegoProject, Vec3 } from './index.js'

export interface EvaluatedAnimationState {
  frame: number
  time: number
  values: Record<string, Record<AnimationProperty, number | boolean | string | Vec3>>
  droppedFrames: number
}

export function easeMode(mode: string, t: number): number {
  const clamped = Math.max(0, Math.min(1, t))
  if (mode === 'ease-in') return clamped * clamped
  if (mode === 'ease-out') return 1 - (1 - clamped) * (1 - clamped)
  if (mode === 'ease-in-out') return clamped < 0.5 ? 2 * clamped * clamped : 1 - Math.pow(-2 * clamped + 2, 2) / 2
  if (mode === 'cubic') return clamped * clamped * (3 - 2 * clamped)
  return clamped
}

export function normalizeFrame(frame: number, duration: number, settings: { loop: boolean; reverse: boolean }): number {
  if (duration <= 0) return 0
  if (settings.reverse) frame = duration - frame
  if (!settings.loop) return Math.max(0, Math.min(duration, frame))
  return ((frame % (duration + 1)) + duration + 1) % (duration + 1)
}

function lerp(a: number, b: number, t: number) { return a + (b - a) * t }

export function interpolateValue(left: number | boolean | string | Vec3, right: number | boolean | string | Vec3, mode: string, t: number): number | boolean | string | Vec3 {
  const eased = easeMode(mode, t)
  if (typeof left === 'boolean' || typeof right === 'boolean') return eased < 1 ? left : right
  if (typeof left === 'string' || typeof right === 'string') return eased < 1 ? left : right
  if (typeof left === 'number' && typeof right === 'number') return lerp(left, right, eased)
  if (Array.isArray(left) && Array.isArray(right)) return left.map((value, index) => lerp(value, right[index] ?? value, eased)) as Vec3
  return left
}

export function evaluateTrack(track: AnimationTrack, frame: number): number | boolean | string | Vec3 | undefined {
  const keyframes = [...track.keyframes].sort((a, b) => a.frame - b.frame)
  if (!keyframes.length) return undefined
  const exact = keyframes.find((keyframe) => keyframe.frame === frame)
  if (exact) return exact.value
  const before = [...keyframes].reverse().find((keyframe) => keyframe.frame < frame)
  const after = keyframes.find((keyframe) => keyframe.frame > frame)
  if (!before) return keyframes[0].value
  if (!after) return before.value
  if (before.interpolation === 'constant') return before.value
  const t = (frame - before.frame) / (after.frame - before.frame)
  return interpolateValue(before.value, after.value, before.interpolation, t)
}

export function evaluateAnimation(project: LegoProject, frame: number): EvaluatedAnimationState {
  const settings = project.animationSettings
  const normalized = normalizeFrame(Math.floor(frame), settings.durationFrames, settings)
  const values: EvaluatedAnimationState['values'] = {}
  project.animations.forEach((clip) => {
    clip.tracks.forEach((track) => {
      if (!track.enabled) return
      const value = evaluateTrack(track, normalized)
      if (value !== undefined) {
        values[track.targetId] ??= {} as Record<AnimationProperty, number | boolean | string | Vec3>
        values[track.targetId][track.property] = value
      }
    })
  })
  return { frame: normalized, time: settings.fps > 0 ? normalized / settings.fps : 0, values, droppedFrames: 0 }
}

export function createClip(name: string, targetId: string, property: AnimationProperty = 'position', durationFrames = 120, fps = 24): AnimationClip {
  const first: AnimationKeyframe = { id: `${targetId}-${property}-start`, frame: 0, value: [0, 0, 0], interpolation: 'linear' }
  const end: AnimationKeyframe = { id: `${targetId}-${property}-end`, frame: durationFrames, value: [0, 0, 0], interpolation: 'linear' }
  return {
    id: `clip-${Date.now().toString(36)}`,
    name,
    fps,
    durationFrames,
    loop: false,
    keyframes: [],
    tracks: [{ id: `track-${targetId}-${property}`, targetId, targetType: 'object', property, keyframes: [first, end], enabled: true }],
  }
}

export function createMinifigureWalkCycle(character: CharacterAsset, fps = 24, durationFrames = 120): AnimationClip {
  const duration = Math.max(1, Math.floor(durationFrames))
  const frames = Array.from({ length: Math.floor(duration / 6) + 1 }, (_, step) => step * 6)
  if (frames.at(-1) !== duration) frames.push(duration)
  const boneIds = new Map(character.rig.bones.map((bone) => [bone.name, bone.id]))
  const limbTracks: Array<[string, number]> = [
    ['Left Leg', 1],
    ['Right Leg', -1],
    ['Left Arm', -1],
    ['Right Arm', 1],
  ]
  const tracks: AnimationTrack[] = limbTracks.flatMap(([boneName, direction]) => {
    const targetId = boneIds.get(boneName)
    if (!targetId) return []
    const keyframes: AnimationKeyframe[] = frames.map((frame) => {
      const swing = Math.sin((frame / 6) * Math.PI / 2)
      return {
        id: `${character.id}-${boneName.toLowerCase().replaceAll(' ', '-')}-${frame}`,
        frame,
        value: [Math.abs(swing) < 1e-10 ? 0 : swing * 0.45 * direction, 0, 0],
        interpolation: 'linear',
      }
    })
    return [{
      id: `${character.id}-${boneName.toLowerCase().replaceAll(' ', '-')}-track`,
      targetId,
      targetType: 'character',
      property: 'rotation',
      keyframes,
      enabled: true,
    }]
  })
  return {
    id: `walk-${character.id}`,
    name: `${character.name} Walk Cycle`,
    fps,
    durationFrames: duration,
    loop: true,
    keyframes: [],
    tracks,
  }
}

export function validateAnimation(project: LegoProject): string[] {
  const issues: string[] = []
  const objectIds = new Set(project.bricks.map((brick) => brick.id))
  const cameraIds = new Set(project.cameras.map((camera) => camera.id))
  const lightIds = new Set(project.lights.map((light) => light.id))
  project.animations.forEach((clip) => {
    if (clip.durationFrames < 1) issues.push(`Animation clip "${clip.name}" has no duration.`)
    if (clip.fps < 1) issues.push(`Animation clip "${clip.name}" has an invalid FPS.`)
    clip.tracks.forEach((track) => {
      if (!objectIds.has(track.targetId) && !cameraIds.has(track.targetId) && !lightIds.has(track.targetId) && !project.characters.some((character) => character.id === track.targetId || character.rig.bones.some((bone) => bone.id === track.targetId))) {
        issues.push(`Track "${track.id}" references missing target "${track.targetId}".`)
      }
      const frames = track.keyframes.map((keyframe) => keyframe.frame)
      if (frames.some((frame) => frame < 0 || frame > clip.durationFrames)) issues.push(`Track "${track.id}" contains a keyframe outside its clip range.`)
    })
  })
  return issues
}

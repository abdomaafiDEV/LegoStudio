export type Vec3 = [number, number, number]

export interface BrickInstance {
  id: string
  type: 'brick' | 'plate' | 'slope' | 'tile'
  name: string
  position: Vec3
  rotation: Vec3
  size: [number, number]
  color: string
  studColor?: string
  material?: { roughness: number; metalness: number; opacity?: number; emissive?: string }
  parentId?: string
  collectionId?: string
  visible?: boolean
  locked?: boolean
  scale?: Vec3
  materialId?: string
}

export interface Collection {
  id: string
  name: string
  parentId?: string
  visible: boolean
  locked: boolean
}

export interface LegoMaterial {
  id: string
  name: string
  baseColor: string
  roughness: number
  metalness: number
  opacity: number
  emissive: string
  transparent: boolean
  preset: 'classic-plastic' | 'glossy-plastic' | 'matte-plastic' | 'transparent' | 'metallic' | 'rubber' | 'glass'
}

export interface SceneLight {
  id: string
  name: string
  type: 'directional' | 'point' | 'spot' | 'ambient' | 'hemisphere'
  position: Vec3
  rotation: Vec3
  color: string
  intensity: number
  range: number
  angle: number
  castShadow: boolean
  visible: boolean
}

export interface SceneCamera {
  id: string
  name: string
  type: 'perspective' | 'orthographic'
  position: Vec3
  target: Vec3
  fov: number
  near: number
  far: number
  active: boolean
}

export interface EnvironmentSettings {
  background: string
  gradient: [string, string]
  ground: { size: number; color: string; grid: boolean; gridScale: number; roughness: number; reflection: boolean }
  fog: { enabled: boolean; near: number; far: number; color: string }
  skyPreset: 'blue-sky' | 'sunset' | 'sunrise' | 'night' | 'studio' | 'dark-cinematic' | 'white-studio'
  ambientIntensity: number
}

export interface AssetReference {
  id: string
  name: string
  category: 'bricks' | 'characters' | 'vehicles' | 'buildings' | 'props' | 'materials' | 'cameras' | 'lights' | 'environments' | 'user'
  kind: 'brick' | 'material' | 'camera' | 'light' | 'environment' | 'group' | 'file'
  source?: string
  favorite?: boolean
  metadata?: Record<string, string>
}

export interface Scene {
  id: string
  name: string
  objects: string[]
  environment: { background: string; fog: boolean }
}

export interface AnimationClip {
  id: string
  name: string
  fps: number
  durationFrames: number
  loop: boolean
  tracks: AnimationTrack[]
  keyframes: Array<{ id: string; objectId: string; frame: number; position: Vec3; rotation: Vec3; scale?: Vec3; visible?: boolean; interpolation?: InterpolationMode }>
}

export type InterpolationMode = 'constant' | 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'cubic'
export type AnimationProperty = 'position' | 'rotation' | 'scale' | 'visibility' | 'color' | 'intensity' | 'fov'

export interface AnimationKeyframe {
  id: string
  frame: number
  value: number | boolean | string | Vec3
  interpolation: InterpolationMode
  handles?: [Vec3, Vec3]
}

export interface AnimationTrack {
  id: string
  targetId: string
  targetType: 'object' | 'camera' | 'light' | 'character' | 'environment'
  property: AnimationProperty
  keyframes: AnimationKeyframe[]
  enabled: boolean
}

export interface RigBone {
  id: string
  name: string
  parentId?: string
  pivot: Vec3
  position: Vec3
  rotation: Vec3
  scale: Vec3
  limits?: { min: Vec3; max: Vec3 }
}

export interface CharacterRig {
  id: string
  name: string
  bones: RigBone[]
  ik: { enabled: boolean; targets: Record<string, Vec3> }
}

export interface CharacterAsset {
  id: string
  name: string
  rig: CharacterRig
  pose: Record<string, Vec3>
  clipIds: string[]
}

export interface AnimationSequence {
  id: string
  name: string
  startFrame: number
  durationFrames: number
  clipId: string
  targetId: string
  loop: boolean
  transitionFrames: number
}

export interface AnimationSettings {
  fps: number
  durationFrames: number
  playbackSpeed: number
  loop: boolean
  reverse: boolean
}

export type RenderPreset = '720p' | '1080p' | '1440p' | '4k' | 'short' | 'square'
export interface RenderSettings {
  preset: RenderPreset
  width: number
  height: number
  fps: number
  startFrame: number
  endFrame: number
  aspectRatio: '16:9' | '9:16' | '1:1'
  samples: 1 | 2 | 4
  shadows: boolean
  motionBlur: boolean
  depthOfField: boolean
  format: 'png' | 'mp4' | 'webm'
}

export interface RenderJob {
  id: string
  projectPath: string
  settings: RenderSettings
  status: 'queued' | 'rendering' | 'completed' | 'cancelled' | 'failed'
  progress: number
  error?: string
  outputPath?: string
}

export interface LegoProject {
  format: 'lego'
  version: '1.0' | '1.1' | '1.2'
  name: string
  modifiedAt: string
  bricks: BrickInstance[]
  scenes: Scene[]
  animations: AnimationClip[]
  assets: string[]
  settings: { gridSize: number; snapToGrid: boolean }
  render?: { width: number; height: number; preset: '1080p' | 'square' | 'short' }
  collections: Collection[]
  materials: LegoMaterial[]
  lights: SceneLight[]
  cameras: SceneCamera[]
  environment: EnvironmentSettings
  assetLibrary: AssetReference[]
  templateId?: string
  characters: CharacterAsset[]
  sequences: AnimationSequence[]
  animationSettings: AnimationSettings
  renderSettings: RenderSettings
}

export const BRICK_LIBRARY = [
  { id: 'brick-2x4', name: 'Brick 2 × 4', type: 'brick' as const, size: [2, 4] as [number, number], color: '#e53935' },
  { id: 'brick-2x2', name: 'Brick 2 × 2', type: 'brick' as const, size: [2, 2] as [number, number], color: '#1976d2' },
  { id: 'brick-1x4', name: 'Brick 1 × 4', type: 'brick' as const, size: [1, 4] as [number, number], color: '#f9a825' },
  { id: 'brick-1x2', name: 'Brick 1 × 2', type: 'brick' as const, size: [1, 2] as [number, number], color: '#43a047' },
  { id: 'plate-4x4', name: 'Plate 4 × 4', type: 'plate' as const, size: [4, 4] as [number, number], color: '#455a64' },
  { id: 'tile-2x2', name: 'Tile 2 × 2', type: 'tile' as const, size: [2, 2] as [number, number], color: '#8e24aa' },
]

export const MATERIAL_PRESETS: LegoMaterial[] = [
  { id: 'mat-classic', name: 'Classic Plastic', baseColor: '#e53935', roughness: 0.32, metalness: 0, opacity: 1, emissive: '#000000', transparent: false, preset: 'classic-plastic' },
  { id: 'mat-glossy', name: 'Glossy Plastic', baseColor: '#1976d2', roughness: 0.12, metalness: 0.08, opacity: 1, emissive: '#000000', transparent: false, preset: 'glossy-plastic' },
  { id: 'mat-matte', name: 'Matte Plastic', baseColor: '#43a047', roughness: 0.78, metalness: 0, opacity: 1, emissive: '#000000', transparent: false, preset: 'matte-plastic' },
  { id: 'mat-transparent', name: 'Transparent LEGO', baseColor: '#77bdfb', roughness: 0.12, metalness: 0, opacity: 0.42, emissive: '#000000', transparent: true, preset: 'transparent' },
  { id: 'mat-metallic', name: 'Metallic LEGO', baseColor: '#aeb4ba', roughness: 0.22, metalness: 0.85, opacity: 1, emissive: '#000000', transparent: false, preset: 'metallic' },
  { id: 'mat-rubber', name: 'Rubber', baseColor: '#202225', roughness: 0.92, metalness: 0, opacity: 1, emissive: '#000000', transparent: false, preset: 'rubber' },
  { id: 'mat-glass', name: 'Glass-like', baseColor: '#d8f2ff', roughness: 0.05, metalness: 0, opacity: 0.22, emissive: '#000000', transparent: true, preset: 'glass' },
]

export const SCENE_TEMPLATES = [
  { id: 'lego-studio', name: 'LEGO Studio Environment', category: 'Studio', description: 'Neutral presentation environment.' },
  { id: 'medieval-village', name: 'LEGO Medieval Village', category: 'Architecture', description: 'Village-ready ground and warm sunset light.' },
  { id: 'modern-city', name: 'LEGO Modern City', category: 'Architecture', description: 'City block scene with blue-sky environment.' },
  { id: 'bedroom', name: 'LEGO Bedroom', category: 'Interior', description: 'Compact indoor room preset.' },
  { id: 'office', name: 'LEGO Office', category: 'Interior', description: 'Indoor cinematic office environment.' },
  { id: 'forest', name: 'LEGO Forest', category: 'Nature', description: 'Outdoor green environment.' },
  { id: 'desert', name: 'LEGO Desert', category: 'Nature', description: 'Sunlit desert ground.' },
  { id: 'space', name: 'LEGO Space Environment', category: 'Space', description: 'Dark cinematic space setup.' },
  { id: 'cinematic-interior', name: 'LEGO Cinematic Interior', category: 'Interior', description: 'Low-key dramatic interior.' },
  { id: 'empty', name: 'Empty Scene', category: 'Starter', description: 'Blank editable scene.' },
] as const

export const ANIMATION_PRESETS = [
  'Idle', 'Walk', 'Run', 'Jump', 'Turn Left', 'Turn Right',
  'Wave', 'Sit', 'Fall', 'Celebrate', 'Point', 'Pick Up Object',
] as const

export function createMinifigureRig(id = 'rig-minifigure', name = 'LEGO Minifigure'): CharacterRig {
  const bones: RigBone[] = [
    { id: 'pelvis', name: 'Pelvis', pivot: [0, 0.8, 0], position: [0, 0.8, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
    { id: 'torso', name: 'Torso', parentId: 'pelvis', pivot: [0, 1.3, 0], position: [0, 1.3, 0], rotation: [0, 0, 0], scale: [1, 1, 1], limits: { min: [-25, -45, -35], max: [25, 45, 35] } },
    { id: 'head', name: 'Head', parentId: 'torso', pivot: [0, 2.2, 0], position: [0, 2.2, 0], rotation: [0, 0, 0], scale: [1, 1, 1], limits: { min: [-35, -80, -25], max: [35, 80, 25] } },
    { id: 'left-arm', name: 'Left Arm', parentId: 'torso', pivot: [-0.55, 1.75, 0], position: [-0.55, 1.75, 0], rotation: [0, 0, 0], scale: [1, 1, 1], limits: { min: [-90, -45, -110], max: [90, 45, 110] } },
    { id: 'right-arm', name: 'Right Arm', parentId: 'torso', pivot: [0.55, 1.75, 0], position: [0.55, 1.75, 0], rotation: [0, 0, 0], scale: [1, 1, 1], limits: { min: [-90, -45, -110], max: [90, 45, 110] } },
    { id: 'left-hand', name: 'Left Hand', parentId: 'left-arm', pivot: [-0.55, 1.05, 0], position: [-0.55, 1.05, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
    { id: 'right-hand', name: 'Right Hand', parentId: 'right-arm', pivot: [0.55, 1.05, 0], position: [0.55, 1.05, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
    { id: 'left-leg', name: 'Left Leg', parentId: 'pelvis', pivot: [-0.28, 0.55, 0], position: [-0.28, 0.55, 0], rotation: [0, 0, 0], scale: [1, 1, 1], limits: { min: [-45, -20, -30], max: [90, 20, 30] } },
    { id: 'right-leg', name: 'Right Leg', parentId: 'pelvis', pivot: [0.28, 0.55, 0], position: [0.28, 0.55, 0], rotation: [0, 0, 0], scale: [1, 1, 1], limits: { min: [-45, -20, -30], max: [90, 20, 30] } },
  ]
  return { id, name, bones, ik: { enabled: true, targets: {} } }
}

export function createMinifigureCharacter(id = `minifigure-${crypto.randomUUID()}`, name = 'LEGO Minifigure'): CharacterAsset {
  const rig = createMinifigureRig(`rig-${id}`, `${name} Rig`)
  return {
    id,
    name,
    rig: {
      ...rig,
      bones: rig.bones.map((bone) => ({
        ...bone,
        id: `${id}-${bone.id}`,
        parentId: bone.parentId ? `${id}-${bone.parentId}` : undefined,
      })),
    },
    pose: {},
    clipIds: [],
  }
}

export function createProject(name = 'Untitled Scene'): LegoProject {
  return {
    format: 'lego',
    version: '1.2',
    name,
    modifiedAt: new Date().toISOString(),
    bricks: [],
    scenes: [{ id: 'scene-main', name: 'Scene Collection', objects: [], environment: { background: '#17191d', fog: true } }],
    animations: [],
    assets: [],
    settings: { gridSize: 1, snapToGrid: true },
    collections: [{ id: 'collection-main', name: 'Scene Collection', parentId: undefined, visible: true, locked: false }],
    materials: MATERIAL_PRESETS.map((material) => ({ ...material })),
    lights: [
      { id: 'light-key', name: 'Key Light', type: 'directional', position: [8, 15, 10], rotation: [-35, 35, 0], color: '#fff4df', intensity: 3, range: 30, angle: 45, castShadow: true, visible: true },
      { id: 'light-fill', name: 'Ambient Light', type: 'hemisphere', position: [0, 12, 0], rotation: [0, 0, 0], color: '#cbdcff', intensity: 1.8, range: 30, angle: 180, castShadow: false, visible: true },
    ],
    cameras: [{ id: 'camera-main', name: 'Perspective Camera', type: 'perspective', position: [11, 9, 14], target: [0, 1.5, 0], fov: 42, near: 0.1, far: 100, active: true }],
    environment: {
      background: '#17191d',
      gradient: ['#8fb8d8', '#d9b987'],
      ground: { size: 32, color: '#24282e', grid: true, gridScale: 1, roughness: 0.88, reflection: false },
      fog: { enabled: true, near: 28, far: 52, color: '#17191d' },
      skyPreset: 'blue-sky',
      ambientIntensity: 1.8,
    },
    assetLibrary: [],
    characters: [],
    sequences: [],
    animationSettings: { fps: 24, durationFrames: 120, playbackSpeed: 1, loop: true, reverse: false },
    renderSettings: { preset: '1080p', width: 1920, height: 1080, fps: 24, startFrame: 0, endFrame: 120, aspectRatio: '16:9', samples: 1, shadows: true, motionBlur: false, depthOfField: false, format: 'mp4' },
  }
}

export function serializeProject(project: LegoProject): string {
  return JSON.stringify(validateProject(project), null, 2)
}

export function parseProject(text: string): LegoProject {
  let value: unknown
  try { value = JSON.parse(text) } catch { throw new Error('Project file is not valid JSON') }
  return validateProject(value)
}

export function validateProject(value: unknown): LegoProject {
  if (!value || typeof value !== 'object') throw new Error('Project must be a JSON object')
  const project = value as Partial<LegoProject>
  if (project.format !== 'lego') throw new Error('Invalid project format')
  if (!['1.0', '1.1', '1.2'].includes(project.version ?? '')) throw new Error('Unsupported project version')
  if (!Array.isArray(project.bricks)) throw new Error('Project bricks must be an array')
  if (!project.name || typeof project.name !== 'string') throw new Error('Project name is required')
  if (!project.settings || typeof project.settings.gridSize !== 'number' || typeof project.settings.snapToGrid !== 'boolean') throw new Error('Project settings are invalid')

  for (const brick of project.bricks) {
    if (!brick || typeof brick.id !== 'string' || typeof brick.name !== 'string') throw new Error('A brick has invalid identity')
    if (!Array.isArray(brick.position) || brick.position.length !== 3 || !brick.position.every(Number.isFinite)) throw new Error(`Brick ${brick.id} has an invalid position`)
    if (!Array.isArray(brick.rotation) || brick.rotation.length !== 3 || !brick.rotation.every(Number.isFinite)) throw new Error(`Brick ${brick.id} has an invalid rotation`)
    if (!Array.isArray(brick.size) || brick.size.length !== 2 || !brick.size.every((n) => Number.isFinite(n) && n > 0)) throw new Error(`Brick ${brick.id} has an invalid size`)
  }
  const brickIds = project.bricks.map((brick) => brick.id)
  if (new Set(brickIds).size !== brickIds.length) throw new Error('Duplicate brick identifiers are not allowed')

  if (project.scenes !== undefined && !Array.isArray(project.scenes)) throw new Error('Project scenes must be an array')
  if (project.animations !== undefined && !Array.isArray(project.animations)) throw new Error('Project animations must be an array')
  if (project.assets !== undefined && !Array.isArray(project.assets)) throw new Error('Project assets must be an array')
  const migrated: LegoProject = {
    ...project,
    version: '1.2',
    modifiedAt: typeof project.modifiedAt === 'string' ? project.modifiedAt : new Date().toISOString(),
    scenes: project.scenes ?? [{ id: 'scene-main', name: 'Scene Collection', objects: [], environment: { background: '#17191d', fog: true } }],
    animations: project.animations ?? [],
    assets: project.assets ?? [],
    collections: project.collections ?? [{ id: 'collection-main', name: 'Scene Collection', visible: true, locked: false }],
    materials: project.materials ?? MATERIAL_PRESETS.map((material) => ({ ...material })),
    lights: project.lights ?? [],
    cameras: project.cameras ?? [{ id: 'camera-main', name: 'Perspective Camera', type: 'perspective', position: [11, 9, 14], target: [0, 1.5, 0], fov: 42, near: 0.1, far: 100, active: true }],
    environment: project.environment ?? createProject(project.name).environment,
    assetLibrary: project.assetLibrary ?? [],
    characters: project.characters ?? [],
    sequences: project.sequences ?? [],
    animationSettings: project.animationSettings ?? { fps: 24, durationFrames: 120, playbackSpeed: 1, loop: true, reverse: false },
    renderSettings: project.renderSettings ?? { preset: '1080p', width: 1920, height: 1080, fps: 24, startFrame: 0, endFrame: 120, aspectRatio: '16:9', samples: 1, shadows: true, motionBlur: false, depthOfField: false, format: 'mp4' },
  } as LegoProject
  return migrated
}

export function addBrick(project: LegoProject, brick: BrickInstance): LegoProject {
  return { ...project, modifiedAt: new Date().toISOString(), bricks: [...project.bricks, brick] }
}

export function removeBrick(project: LegoProject, brickId: string): LegoProject {
  return { ...project, modifiedAt: new Date().toISOString(), bricks: project.bricks.filter((brick) => brick.id !== brickId) }
}

export function moveBrick(project: LegoProject, brickId: string, position: Vec3): LegoProject {
  return { ...project, modifiedAt: new Date().toISOString(), bricks: project.bricks.map((brick) => brick.id === brickId ? { ...brick, position } : brick) }
}

export function setBrickMaterial(project: LegoProject, brickId: string, color: string): LegoProject {
  return { ...project, modifiedAt: new Date().toISOString(), bricks: project.bricks.map((brick) => brick.id === brickId ? { ...brick, color } : brick) }
}

export interface ValidationIssue {
  severity: 'error' | 'warning'
  code: string
  message: string
  objectId?: string
}

export function validateScene(project: LegoProject): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const brickIds = new Set(project.bricks.map((brick) => brick.id))
  const collectionIds = new Set(project.collections.map((collection) => collection.id))
  const materialIds = new Set(project.materials.map((material) => material.id))
  const cameraIds = new Set(project.cameras.map((camera) => camera.id))

  project.bricks.forEach((brick) => {
    if (!brick.position.every(Number.isFinite) || !brick.rotation.every(Number.isFinite) || (brick.scale !== undefined && !brick.scale.every(Number.isFinite))) {
      issues.push({ severity: 'error', code: 'INVALID_TRANSFORM', message: `Object "${brick.name}" has an invalid transform.`, objectId: brick.id })
    }
    if (brick.parentId && !brickIds.has(brick.parentId)) {
      issues.push({ severity: 'error', code: 'BROKEN_PARENT', message: `Object "${brick.name}" references missing parent "${brick.parentId}".`, objectId: brick.id })
    }
    if (brick.collectionId && !collectionIds.has(brick.collectionId)) {
      issues.push({ severity: 'error', code: 'INVALID_COLLECTION', message: `Object "${brick.name}" references a missing collection.`, objectId: brick.id })
    }
    if (brick.materialId && !materialIds.has(brick.materialId)) {
      issues.push({ severity: 'error', code: 'INVALID_MATERIAL', message: `Object "${brick.name}" references a missing material.`, objectId: brick.id })
    }
  })
  project.scenes.forEach((scene) => {
    scene.objects.forEach((objectId) => {
      if (!brickIds.has(objectId)) issues.push({ severity: 'error', code: 'INVALID_OBJECT_REFERENCE', message: `Scene "${scene.name}" references missing object "${objectId}".`, objectId })
    })
  })
  project.collections.forEach((collection) => {
    if (collection.parentId && !collectionIds.has(collection.parentId)) {
      issues.push({ severity: 'error', code: 'BROKEN_COLLECTION_PARENT', message: `Collection "${collection.name}" references a missing parent.`, objectId: collection.id })
    }
  })
  if (project.lights.length > 12) issues.push({ severity: 'warning', code: 'LIGHT_COUNT', message: `Scene uses ${project.lights.length} lights; this may reduce rendering performance.` })
  if (project.bricks.length > 5000) issues.push({ severity: 'warning', code: 'SCENE_COMPLEXITY', message: `Scene contains ${project.bricks.length} objects; large scenes may impact performance.` })
  if (project.cameras.length === 0) issues.push({ severity: 'error', code: 'NO_CAMERA', message: 'Scene has no camera.' })
  if (project.cameras.filter((camera) => camera.active).length > 1) issues.push({ severity: 'warning', code: 'MULTIPLE_ACTIVE_CAMERAS', message: 'Multiple cameras are marked active.' })
  if (cameraIds.size !== project.cameras.length) issues.push({ severity: 'error', code: 'DUPLICATE_CAMERA_ID', message: 'Camera identifiers must be unique.' })
  return issues
}

export function applySceneTemplate(project: LegoProject, templateId: string): LegoProject {
  const template = SCENE_TEMPLATES.find((item) => item.id === templateId)
  if (!template) throw new Error(`Unknown scene template: ${templateId}`)
  const environmentPresets: Record<string, EnvironmentSettings['skyPreset']> = {
    'lego-studio': 'studio',
    'medieval-village': 'sunset',
    'modern-city': 'blue-sky',
    bedroom: 'studio',
    office: 'studio',
    forest: 'blue-sky',
    desert: 'sunrise',
    space: 'night',
    'cinematic-interior': 'dark-cinematic',
    empty: 'studio',
  }
  const skyPreset = environmentPresets[templateId] ?? 'studio'
  const isNight = skyPreset === 'night' || skyPreset === 'dark-cinematic'
  const environment = {
    ...project.environment,
    skyPreset,
    background: isNight ? '#090d18' : skyPreset === 'sunset' ? '#7a3d32' : skyPreset === 'sunrise' ? '#c58a64' : skyPreset === 'white-studio' ? '#f2f3f5' : '#17191d',
  }
  return { ...project, templateId, environment, modifiedAt: new Date().toISOString() }
}

export class ProjectHistory {
  private past: LegoProject[] = []
  private future: LegoProject[] = []

  commit(current: LegoProject, next: LegoProject): LegoProject {
    this.past.push(current)
    if (this.past.length > 100) this.past.shift()
    this.future = []
    return next
  }
  undo(current: LegoProject): LegoProject {
    const previous = this.past.pop()
    if (!previous) return current
    this.future.unshift(current)
    return previous
  }
  redo(current: LegoProject): LegoProject {
    const next = this.future.shift()
    if (!next) return current
    this.past.push(current)
    return next
  }
  get canUndo() { return this.past.length > 0 }
  get canRedo() { return this.future.length > 0 }
}

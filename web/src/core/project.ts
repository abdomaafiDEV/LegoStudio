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
}

export interface LegoProject {
  format: 'lego'
  version: '1.0'
  name: string
  modifiedAt: string
  bricks: BrickInstance[]
  settings: {
    gridSize: number
    snapToGrid: boolean
  }
}

export const BRICK_LIBRARY = [
  { name: 'Brick 2 × 4', type: 'brick' as const, size: [2, 4] as [number, number], color: '#e53935' },
  { name: 'Brick 2 × 2', type: 'brick' as const, size: [2, 2] as [number, number], color: '#1976d2' },
  { name: 'Brick 1 × 4', type: 'brick' as const, size: [1, 4] as [number, number], color: '#f9a825' },
  { name: 'Brick 1 × 2', type: 'brick' as const, size: [1, 2] as [number, number], color: '#43a047' },
  { name: 'Plate 4 × 4', type: 'plate' as const, size: [4, 4] as [number, number], color: '#455a64' },
  { name: 'Tile 2 × 2', type: 'tile' as const, size: [2, 2] as [number, number], color: '#8e24aa' },
]

export function createProject(name = 'Untitled Scene'): LegoProject {
  return {
    format: 'lego',
    version: '1.0',
    name,
    modifiedAt: new Date().toISOString(),
    settings: { gridSize: 1, snapToGrid: true },
    bricks: [],
  }
}

export function validateProject(value: unknown): LegoProject {
  if (!value || typeof value !== 'object') throw new Error('Project must be a JSON object')
  const project = value as Partial<LegoProject>
  if (project.format !== 'lego') throw new Error('Invalid project format')
  if (project.version !== '1.0') throw new Error('Unsupported project version')
  if (!Array.isArray(project.bricks)) throw new Error('Project bricks must be an array')
  if (!project.settings) throw new Error('Project settings are missing')
  return project as LegoProject
}

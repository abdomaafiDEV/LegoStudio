import type { LegoProject } from './index.js'

export interface AIProvider {
  id: string
  name: string
  available(): Promise<boolean>
  generate(prompt: string, project: LegoProject): Promise<{ summary: string; project: LegoProject }>
}

export class OfflineSceneAdapter implements AIProvider {
  id = 'offline-scenes'
  name = 'Offline Scene Templates'
  async available() { return true }
  async generate(prompt: string, project: LegoProject) {
    const lower = prompt.toLowerCase()
    const environment = lower.includes('night') ? '#090d18' : lower.includes('sunset') ? '#7a3d32' : project.environment.background
    return { summary: `Offline scene suggestion applied for: ${prompt}`, project: { ...project, environment: { ...project.environment, background: environment }, modifiedAt: new Date().toISOString() } }
  }
}

export interface AICommandResult {
  ok: boolean
  summary: string
  project: LegoProject
}

export async function assistProject(prompt: string, project: LegoProject, provider?: AIProvider): Promise<AICommandResult> {
  const adapter = provider ?? new OfflineSceneAdapter()
  const lower = prompt.toLowerCase()
  let next = project
  if (lower.includes('sunset') || lower.includes('sunrise')) {
    next = { ...next, environment: { ...next.environment, skyPreset: lower.includes('sunrise') ? 'sunrise' : 'sunset', background: lower.includes('sunrise') ? '#c58a64' : '#7a3d32' } }
  }
  if (lower.includes('night') || lower.includes('dark')) {
    next = { ...next, environment: { ...next.environment, skyPreset: 'night', background: '#090d18' } }
  }
  if (lower.includes('medieval')) next = { ...next, templateId: 'medieval-village' }
  if (lower.includes('modern city') || lower.includes('city')) next = { ...next, templateId: 'modern-city' }
  if (lower.includes('camera')) {
    next = { ...next, cameras: next.cameras.map((camera) => camera.active ? { ...camera, position: lower.includes('close') ? [4, 3, 6] : [11, 9, 14], fov: lower.includes('close') ? 28 : 42 } : camera) }
  }
  if (lower.includes('walk')) {
    next = { ...next, sequences: [...next.sequences, { id: `sequence-${crypto.randomUUID()}`, name: 'Walk Sequence', startFrame: 0, durationFrames: 48, clipId: 'walk', targetId: 'character-main', loop: true, transitionFrames: 8 }] }
  }
  if (await adapter.available()) {
    const result = await adapter.generate(prompt, next)
    return { ok: true, summary: result.summary, project: result.project }
  }
  return { ok: false, summary: 'AI provider is unavailable', project: next }
}

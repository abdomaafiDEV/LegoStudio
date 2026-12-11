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

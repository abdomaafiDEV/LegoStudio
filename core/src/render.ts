import type { LegoProject, RenderSettings } from './index.js'

export const RENDER_PRESETS: Record<string, { width: number; height: number; aspectRatio: '16:9' | '9:16' | '1:1' }> = {
  '720p': { width: 1280, height: 720, aspectRatio: '16:9' },
  '1080p': { width: 1920, height: 1080, aspectRatio: '16:9' },
  '1440p': { width: 2560, height: 1440, aspectRatio: '16:9' },
  '4k': { width: 3840, height: 2160, aspectRatio: '16:9' },
  short: { width: 1080, height: 1920, aspectRatio: '9:16' },
  square: { width: 1080, height: 1080, aspectRatio: '1:1' },
}

export function resolveRenderSettings(project: LegoProject, preset?: string): RenderSettings {
  const selected = preset ? RENDER_PRESETS[preset] : RENDER_PRESETS[project.renderSettings.preset]
  if (!selected) throw new Error(`Unknown render preset: ${preset}`)
  return {
    ...project.renderSettings,
    preset: preset as LegoProject['renderSettings']['preset'],
    width: selected.width,
    height: selected.height,
    aspectRatio: selected.aspectRatio,
  }
}

export function renderFramePlan(project: LegoProject, frame: number): string {
  const width = project.renderSettings.width
  const height = project.renderSettings.height
  const gradient = project.environment.gradient
  return `LEGO_FRAME:${frame}:${width}x${height}:${project.environment.background}:${gradient.join(',')}:${project.bricks.length}`
}

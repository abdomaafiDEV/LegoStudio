import { describe, expect, it } from 'vitest'
import { createProject } from './index'
import { renderFramePlan, resolveRenderSettings } from './render'

describe('render configuration', () => {
  it('resolves delivery presets', () => {
    const project = createProject('Render')
    expect(resolveRenderSettings(project, 'short')).toMatchObject({ width: 1080, height: 1920, aspectRatio: '9:16' })
  })
  it('produces deterministic frame plans', () => {
    const project = createProject('Render')
    expect(renderFramePlan(project, 12)).toBe(renderFramePlan(project, 12))
  })
})

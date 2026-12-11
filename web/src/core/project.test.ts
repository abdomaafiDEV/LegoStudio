import { describe, expect, it } from 'vitest'
import { createProject, validateProject } from '@lego-studio/core'

describe('LEGO project format', () => {
  it('creates a valid version 1 project', () => {
    const project = createProject('Test Scene')
    expect(validateProject(project)).toEqual(project)
  })

  it('rejects unsupported formats', () => {
    expect(() => validateProject({ format: 'other', version: '1.0', bricks: [] })).toThrow('Invalid project format')
  })

  it('rejects unsupported versions', () => {
    expect(() => validateProject({ format: 'lego', version: '2.0', bricks: [], settings: {} })).toThrow('Unsupported project version')
  })

  it('requires a brick array', () => {
    expect(() => validateProject({ format: 'lego', version: '1.0', name: 'Test', settings: {} })).toThrow('Project bricks must be an array')
  })
})

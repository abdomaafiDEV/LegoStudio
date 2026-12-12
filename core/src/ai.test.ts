import { describe, expect, it, vi } from 'vitest'
import { createProject, serializeProject } from './index'
import { AIProviderError, OpenAICompatibleProvider } from './ai'

const project = createProject('Remote AI')
const completion = (value: unknown) => new Response(JSON.stringify({
  choices: [{ message: { content: JSON.stringify(value) } }],
}), { status: 200, headers: { 'content-type': 'application/json' } })

describe('OpenAI-compatible AI provider', () => {
  it('sends an authenticated request and validates the returned shared project', async () => {
    const fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test-secret')
      const request = JSON.parse(String(init?.body))
      expect(request.model).toBe('test-model')
      return completion({ summary: 'Added a brick', project: { ...project, bricks: [{ id: 'brick-1', type: 'brick', name: 'Brick', position: [0, 0, 0], rotation: [0, 0, 0], size: [2, 4], color: '#ff0000' }] } })
    })
    const provider = new OpenAICompatibleProvider({ endpoint: 'https://ai.example/v1', model: 'test-model', apiKey: 'test-secret', fetch })
    const result = await provider.generate('Add a brick', project)
    expect(result.summary).toBe('Added a brick')
    expect(result.project.bricks).toHaveLength(1)
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('supports streamed completions and emits tokens', async () => {
    const responseText = JSON.stringify({ summary: 'Streamed', project })
    const chunks = [...responseText].map((token) => `data: ${JSON.stringify({ choices: [{ delta: { content: token } }] })}\n\n`).join('')
    const fetch = vi.fn(async () => new Response(chunks, { status: 200 }))
    const onToken = vi.fn()
    const provider = new OpenAICompatibleProvider({ endpoint: 'https://ai.example/v1/chat/completions', model: 'test-model', stream: true, onToken, fetch })
    const result = await provider.generate('Keep the scene', project)
    expect(result.summary).toBe('Streamed')
    expect(onToken).toHaveBeenCalled()
    expect(onToken.mock.calls.map(([token]) => token).join('')).toBe(responseText)
  })

  it('retries transient service failures and does not expose credentials in errors', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(completion({ summary: 'Recovered', project }))
    const provider = new OpenAICompatibleProvider({ endpoint: 'https://ai.example/v1', model: 'test-model', apiKey: 'private-key', maxRetries: 1, fetch })
    await expect(provider.generate('Retry safely', project)).resolves.toMatchObject({ summary: 'Recovered' })
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(serializeProject(project)).not.toContain('private-key')
  })

  it('rejects invalid projects and propagates caller cancellation', async () => {
    const invalidProvider = new OpenAICompatibleProvider({
      endpoint: 'https://ai.example/v1',
      model: 'test-model',
      maxRetries: 0,
      fetch: vi.fn(async () => completion({ summary: 'Invalid', project: { format: 'nope' } })),
    })
    await expect(invalidProvider.generate('Corrupt it', project)).rejects.toThrow('invalid LEGO project')

    const controller = new AbortController()
    controller.abort(new Error('cancelled by caller'))
    const provider = new OpenAICompatibleProvider({ endpoint: 'https://ai.example/v1', model: 'test-model', fetch: vi.fn() })
    await expect(provider.generate('Cancel', project, { signal: controller.signal })).rejects.toThrow('cancelled by caller')
  })

  it('aborts timed-out network requests', async () => {
    const provider = new OpenAICompatibleProvider({
      endpoint: 'https://ai.example/v1',
      model: 'test-model',
      timeoutMs: 5,
      maxRetries: 0,
      fetch: vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true })
      })),
    })
    await expect(provider.generate('Wait forever', project)).rejects.toThrow('timed out')
  })

  it('requires HTTPS outside localhost and bounds retry settings', () => {
    expect(() => new OpenAICompatibleProvider({ endpoint: 'http://example.com', model: 'm' })).toThrow('HTTPS')
    expect(() => new OpenAICompatibleProvider({ endpoint: 'https://user:pass@ai.example', model: 'm' })).toThrow('credentials')
    expect(() => new OpenAICompatibleProvider({ endpoint: 'https://ai.example', model: 'm', maxRetries: 9 })).toThrow('between 0 and 5')
    expect(AIProviderError).toBeDefined()
  })
})

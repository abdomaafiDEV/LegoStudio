import { parseProject, type LegoProject } from './index.js'

export interface AIProvider {
  id: string
  name: string
  available(): Promise<boolean>
  generate(prompt: string, project: LegoProject, options?: { signal?: AbortSignal }): Promise<{ summary: string; project: LegoProject }>
}

export interface RemoteAIProviderOptions {
  endpoint: string
  model: string
  apiKey?: string
  timeoutMs?: number
  maxRetries?: number
  stream?: boolean
  onToken?: (token: string) => void
  fetch?: typeof fetch
}

export class AIProviderError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message)
    this.name = 'AIProviderError'
  }
}

export class OpenAICompatibleProvider implements AIProvider {
  id = 'openai-compatible'
  name = 'OpenAI-compatible API'
  private readonly endpoint: URL
  private readonly request: typeof fetch
  private readonly timeoutMs: number
  private readonly maxRetries: number

  constructor(private readonly options: RemoteAIProviderOptions) {
    let endpoint: URL
    try { endpoint = new URL(options.endpoint) } catch { throw new Error('AI endpoint must be a valid URL') }
    if (endpoint.protocol !== 'https:' && endpoint.hostname !== 'localhost' && endpoint.hostname !== '127.0.0.1' && endpoint.hostname !== '[::1]') {
      throw new Error('AI endpoint must use HTTPS, except for localhost')
    }
    if (endpoint.username || endpoint.password) throw new Error('AI endpoint must not contain credentials')
    if (!options.model.trim()) throw new Error('AI model is required')
    const path = endpoint.pathname.replace(/\/+$/, '')
    endpoint.pathname = path.endsWith('/chat/completions') ? path : `${path}/chat/completions`
    this.endpoint = endpoint
    this.request = options.fetch ?? fetch
    this.timeoutMs = options.timeoutMs ?? 60_000
    this.maxRetries = options.maxRetries ?? 2
    if (!Number.isInteger(this.timeoutMs) || this.timeoutMs < 1) throw new Error('AI timeout must be a positive integer')
    if (!Number.isInteger(this.maxRetries) || this.maxRetries < 0 || this.maxRetries > 5) throw new Error('AI retries must be between 0 and 5')
  }

  async available() {
    return true
  }

  async generate(prompt: string, project: LegoProject, options: { signal?: AbortSignal } = {}) {
    const body = {
      model: this.options.model,
      stream: this.options.stream ?? false,
      ...(this.options.stream ? {} : { response_format: { type: 'json_object' } }),
      messages: [
        {
          role: 'system',
          content: 'You are a LEGO Studio scene assistant. Return only a JSON object with a string "summary" and a complete "project" object using the supplied LEGO project schema. Preserve existing project content unless the user asks to change it.',
        },
        { role: 'user', content: `Request:\n${prompt}\n\nCurrent project:\n${JSON.stringify(project)}` },
      ],
    }
    let content = ''
    for (let attempt = 0; ; attempt++) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(new Error('AI request timed out')), this.timeoutMs)
      const cancel = () => controller.abort(options.signal?.reason)
      options.signal?.addEventListener('abort', cancel, { once: true })
      if (options.signal?.aborted) cancel()
      try {
        const response = await this.request(this.endpoint, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...(this.options.apiKey ? { authorization: `Bearer ${this.options.apiKey}` } : {}),
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        })
        if (!response.ok) {
          if (isRetryable(response.status) && attempt < this.maxRetries) {
            await wait(retryDelay(response.headers.get('retry-after'), attempt), options.signal)
            continue
          }
          throw new AIProviderError(`AI provider returned HTTP ${response.status}`, response.status)
        }
        content = this.options.stream
          ? await readStream(response, this.options.onToken)
          : await readCompletion(response)
        break
      } catch (error) {
        if (error instanceof AIProviderError) throw error
        if (options.signal?.aborted) throw options.signal.reason ?? new DOMException('The operation was aborted', 'AbortError')
        if (controller.signal.aborted) {
          if (controller.signal.reason instanceof Error && controller.signal.reason.message === 'AI request timed out' && attempt < this.maxRetries) {
            await wait(retryDelay(null, attempt), options.signal)
            continue
          }
          throw new AIProviderError(controller.signal.reason instanceof Error && controller.signal.reason.message === 'AI request timed out' ? 'AI request timed out' : 'AI request was cancelled')
        }
        if (attempt >= this.maxRetries) throw new AIProviderError('AI provider request failed')
        await wait(retryDelay(null, attempt), options.signal)
      } finally {
        clearTimeout(timer)
        options.signal?.removeEventListener('abort', cancel)
      }
    }
    return parseGeneratedProject(content)
  }
}

async function readCompletion(response: Response): Promise<string> {
  let data: unknown
  try { data = await response.json() } catch { throw new AIProviderError('AI provider returned invalid JSON') }
  const choice = (data as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0]
  if (typeof choice?.message?.content !== 'string') throw new AIProviderError('AI provider response did not contain a completion')
  return choice.message.content
}

async function readStream(response: Response, onToken?: (token: string) => void): Promise<string> {
  if (!response.body) throw new AIProviderError('AI provider response has no stream body')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let content = ''
  const consumeLine = (line: string) => {
    if (!line.startsWith('data:')) return
    const payload = line.slice(5).trim()
    if (!payload || payload === '[DONE]') return
    let event: { choices?: Array<{ delta?: { content?: unknown } }> }
    try { event = JSON.parse(payload) } catch { throw new AIProviderError('AI provider sent malformed stream data') }
    const token = event.choices?.[0]?.delta?.content
    if (typeof token === 'string') {
      content += token
      onToken?.(token)
      if (content.length > 10_000_000) throw new AIProviderError('AI provider response exceeded the size limit')
    }
  }
  try {
    while (true) {
      const { done, value } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      const lines = buffer.split(/\r?\n/)
      buffer = lines.pop() ?? ''
      for (const line of lines) consumeLine(line)
      if (done) break
    }
    if (buffer) consumeLine(buffer)
  } finally {
    reader.releaseLock()
  }
  return content
}

function parseGeneratedProject(content: string) {
  let value: unknown
  try { value = JSON.parse(content) } catch { throw new AIProviderError('AI response was not valid JSON') }
  if (!value || typeof value !== 'object' || typeof (value as { summary?: unknown }).summary !== 'string' || !(value as { project?: unknown }).project) {
    throw new AIProviderError('AI response must contain a summary and project')
  }
  try {
    const project = parseProject(JSON.stringify((value as { project: unknown }).project))
    return { summary: (value as { summary: string }).summary, project }
  } catch {
    throw new AIProviderError('AI response contained an invalid LEGO project')
  }
}

function isRetryable(status: number) {
  return status === 408 || status === 429 || status >= 500
}

function retryDelay(retryAfter: string | null, attempt: number) {
  if (retryAfter && /^\d+(\.\d+)?$/.test(retryAfter)) return Math.min(Number(retryAfter) * 1000, 10_000)
  return Math.min(250 * 2 ** attempt, 2_000)
}

function wait(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason)
    const finish = () => {
      signal?.removeEventListener('abort', abort)
      resolve()
    }
    const timer = setTimeout(finish, ms)
    const abort = () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      reject(signal?.reason)
    }
    signal?.addEventListener('abort', abort, { once: true })
  })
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

export async function assistProject(prompt: string, project: LegoProject, provider?: AIProvider, options?: { signal?: AbortSignal }): Promise<AICommandResult> {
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
    const result = await adapter.generate(prompt, next, options)
    return { ok: true, summary: result.summary, project: result.project }
  }
  return { ok: false, summary: 'AI provider is unavailable', project: next }
}

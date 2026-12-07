import { dequal } from 'dequal'
import { parse as parseYAML, stringify as stringifyYAML } from 'yaml'
import {
  type GoDoxyError,
  api as defaultApi,
  createAbortableRequest,
  isAbortError,
  normalizeGoDoxyError,
} from './api-client'
import { getDiffs } from './diff'

export type ConfigFileType = 'config' | 'provider' | 'middleware'

export interface ConfigFileRef {
  type: ConfigFileType
  filename: string
  isNewFile?: boolean
}

export interface ConfigFileTransport {
  getContent: (file: ConfigFileRef, signal: AbortSignal) => Promise<string>
  setContent: (file: ConfigFileRef, yamlText: string, signal?: AbortSignal) => Promise<void>
  validateContent: (
    type: ConfigFileType,
    yamlText: string,
    signal: AbortSignal
  ) => Promise<GoDoxyError | null>
}

export interface ConfigDocumentSessionOptions {
  transport?: ConfigFileTransport
  validateDebounceMs?: number
}

function cloneValue<T>(value: T): T {
  if (value === undefined || value === null || typeof value !== 'object') {
    return value
  }
  return structuredClone($state.snapshot(value)) as T
}

export function createDefaultConfigTransport(): ConfigFileTransport {
  return {
    async getContent(file, signal) {
      const response = await defaultApi.file.get(
        { type: file.type, filename: file.filename },
        { format: 'text', signal }
      )
      return typeof response.data === 'string' ? response.data : ''
    },
    async setContent(file, yamlText, signal) {
      await defaultApi.file.set(
        { type: file.type, filename: file.filename },
        yamlText,
        { signal }
      )
    },
    async validateContent(type, yamlText, signal) {
      try {
        await defaultApi.file.validate({ type }, yamlText, {
          type: 'text/plain',
          signal,
        })
        return null
      } catch (err) {
        if (isAbortError(err)) throw err
        return normalizeGoDoxyError(err, 'Validation failed')
      }
    },
  }
}

export class ConfigDocumentSession<T = Record<string, unknown>> {
  #file = $state<ConfigFileRef>({ type: 'config', filename: 'config.yml' })
  #yamlText = $state('')
  #originalYamlText = $state('')
  #parsedObject = $state.raw<T | undefined>(undefined)
  #originalObject = $state.raw<T | undefined>(undefined)
  #isLoading = $state(false)
  #loadError = $state<string | null>(null)
  #validateError = $state<GoDoxyError | null>(null)
  #isSaving = $state(false)
  #savedAt = $state<number | null>(null)

  #isDirty = $derived.by(() => {
    const baseline =
      this.#file.isNewFile && this.#originalObject === undefined ? null : this.#originalObject
    try {
      const parsed = parseYAML(this.#yamlText)
      if (!dequal(baseline, parsed)) return true
      return !this.#file.isNewFile && this.#yamlText !== this.#originalYamlText
    } catch {
      return true
    }
  })

  #changedPaths = $derived.by(() => getDiffs(this.#originalObject, this.#parsedObject))

  #transport: ConfigFileTransport
  #validateDebounceMs: number
  #loadAbort = createAbortableRequest()
  #validateAbort = createAbortableRequest()
  #validateTimer: ReturnType<typeof setTimeout> | null = null

  constructor(options: ConfigDocumentSessionOptions = {}) {
    this.#transport = options.transport ?? createDefaultConfigTransport()
    this.#validateDebounceMs = options.validateDebounceMs ?? 250
  }

  get file(): ConfigFileRef {
    return this.#file
  }

  get yamlText(): string {
    return this.#yamlText
  }

  get parsedObject(): T | undefined {
    return this.#parsedObject
  }

  get originalObject(): T | undefined {
    return this.#originalObject
  }

  get isLoading(): boolean {
    return this.#isLoading
  }

  get loadError(): string | null {
    return this.#loadError
  }

  get validateError(): GoDoxyError | null {
    return this.#validateError
  }

  get isSaving(): boolean {
    return this.#isSaving
  }

  get savedAt(): number | null {
    return this.#savedAt
  }

  get isDirty(): boolean {
    return this.#isDirty
  }

  get changedPaths(): string[] {
    return this.#changedPaths
  }

  async load(file: ConfigFileRef): Promise<void> {
    this.#cancelValidation()
    const signal = this.#loadAbort.nextSignal()

    this.#file = { ...file }
    this.#loadError = null
    this.#validateError = null
    this.#savedAt = null

    if (file.isNewFile) {
      this.#yamlText = ''
      this.#originalYamlText = ''
      this.#parsedObject = undefined
      this.#originalObject = undefined
      this.#isLoading = false
      return
    }

    this.#isLoading = true
    try {
      const content = await this.#transport.getContent(file, signal)
      if (signal.aborted) return

      this.#yamlText = content
      this.#originalYamlText = content
      try {
        const parsed = parseYAML(content) as T
        this.#parsedObject = cloneValue(parsed)
        this.#originalObject = cloneValue(parsed)
        this.#validateError = null
        void this.validateNow()
      } catch (parseErr) {
        this.#parsedObject = undefined
        this.#originalObject = undefined
        this.#validateError = normalizeGoDoxyError(parseErr, 'Invalid YAML')
      }
    } catch (err) {
      if (isAbortError(err) || signal.aborted) return
      this.#loadError = normalizeGoDoxyError(err, 'Failed to load file').message
    } finally {
      if (!signal.aborted) {
        this.#isLoading = false
      }
    }
  }

  updateFromForm(nextObject: T): void {
    const cloned = cloneValue(nextObject)
    this.#parsedObject = cloned
    this.#yamlText = cloned === undefined ? '' : stringifyYAML(cloned)
    this.#scheduleValidation()
  }

  updateFromYaml(nextYaml: string): void {
    this.#yamlText = nextYaml
    try {
      const parsed = parseYAML(nextYaml) as T
      this.#parsedObject = parsed
      this.#validateError = null
      this.#scheduleValidation()
    } catch (err) {
      this.#cancelValidation()
      this.#validateError = normalizeGoDoxyError(err, 'Invalid YAML')
    }
  }

  async validateNow(): Promise<GoDoxyError | null> {
    this.#clearValidateTimer()
    const signal = this.#validateAbort.nextSignal()
    const type = this.#file.type
    const yamlText = this.#yamlText

    try {
      const err = await this.#transport.validateContent(type, yamlText, signal)
      if (signal.aborted) return this.#validateError
      this.#validateError = err
      return err
    } catch (err) {
      if (isAbortError(err) || signal.aborted) {
        return this.#validateError
      }
      const normalized = normalizeGoDoxyError(err, 'Validation failed')
      this.#validateError = normalized
      return normalized
    }
  }

  async save(): Promise<boolean> {
    if (this.#isSaving) return false
    this.#isSaving = true
    try {
      await this.#transport.setContent(this.#file, this.#yamlText)
      this.#cancelValidation()
      this.#validateError = null
      this.#file = { ...this.#file, isNewFile: false }
      this.#originalObject = cloneValue(this.#parsedObject)
      this.#originalYamlText = this.#yamlText
      this.#savedAt = Date.now()
      return true
    } catch (err) {
      this.#validateError = normalizeGoDoxyError(err, 'Failed to save file')
      return false
    } finally {
      this.#isSaving = false
    }
  }

  destroy(): void {
    this.#loadAbort.abort()
    this.#cancelValidation()
  }

  #scheduleValidation(): void {
    this.#clearValidateTimer()
    this.#validateTimer = setTimeout(() => {
      this.#validateTimer = null
      void this.validateNow()
    }, this.#validateDebounceMs)
  }

  #clearValidateTimer(): void {
    if (this.#validateTimer) {
      clearTimeout(this.#validateTimer)
      this.#validateTimer = null
    }
  }

  #cancelValidation(): void {
    this.#clearValidateTimer()
    this.#validateAbort.abort()
  }
}

export type ConfigFileType = 'config' | 'provider' | 'middleware'

export interface ConfigFile {
  type: ConfigFileType
  filename: string
  isNewFile?: boolean
}

export type ConfigFileList = Record<ConfigFileType, string[]>

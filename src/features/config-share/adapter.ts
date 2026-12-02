import type { ConfigObject, SharePayload, ShareProject } from './core'

export interface BatchSharePatch {
  patch: ConfigObject
  replacePaths?: string[]
  deletePaths?: string[]
}

export interface ConfigShareAdapter<T> {
  project: ShareProject
  privacyNotice: string
  applyNotice: string
  sections?: ReadonlyArray<{ id: string; label: string }>
  exportConfig(current: T, selectedSections?: readonly string[]): SharePayload
  mergeStored?(current: ConfigObject, payload: unknown): ConfigObject
  prepareBatchPatch?(current: T, payload: unknown): BatchSharePatch
  preview(current: T, payload: unknown): {
    config: T
    groups: Array<{ name: string; count: number }>
    count: number
    ignored: number
    linkedChangeCount?: number
    linkedDisabledCount?: number
    batchPatch?: BatchSharePatch
  }
}

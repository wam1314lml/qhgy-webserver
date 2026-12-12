declare module 'virtual:game-config-fields' {
  export const configFieldSections: { id: string; tab: string; title: string; keywords: string }[]
  export const configFieldRows: import('../utils/configMissing').ConfigFieldRow[]
}

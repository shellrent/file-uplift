// Public ESM/CommonJS entry point: named exports only. Optional integrations (the adapter
// of GH-9) live in separate entries that import this one.
import { startAutoInit } from './src/data-api.js'

export { default as FileUplift } from './src/file-uplift.js'
export { init } from './src/data-api.js'
export { default as VERSION } from './src/version.js'

// After the component has been registered by the imports above (GH-1).
startAutoInit()

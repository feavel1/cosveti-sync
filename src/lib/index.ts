// Reexport your entry components here
// Main entry point for cosveti-sync package

export { useTiptapSync } from './tiptap/index.js';
export { TiptapSyncClient } from './client/index.js';
export { tiptapSyncConfig } from './component/convex.config.js';
// Types
export type { UseSyncOptions, InitialState, SyncContext } from './tiptap/types.js';
export type { SyncApi } from './client/index.js';

import type { Content } from '@tiptap/core';
import type { SyncApi } from '../client/index.js';
import type { ConvexClient } from 'convex/browser';

export type UseSyncOptions = {
	onSyncError?: (error: Error) => void;
	snapshotDebounceMs?: number;
	debug?: boolean;
};

export type InitialState = {
	initialContent: Content | null;
	initialVersion?: number;
	restoredSteps?: object[];
};

export type SyncContext = {
	convex: ConvexClient;
	id: string;
	syncApi: SyncApi;
	opts?: UseSyncOptions;
};

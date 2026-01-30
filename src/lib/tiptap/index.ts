import { getCachedState } from './getCachedState.js';
import type { InitialState, UseSyncOptions } from './types.js';
import type { Content } from '@tiptap/core';
import { derived, writable, type Writable } from 'svelte/store';
import { syncExtension } from './syncExtension.js';
import type { SyncApi } from '../client/index.js';
import type { JSONContent } from '@tiptap/core';
import type { OptimisticLocalStore } from 'convex/browser';
import { useConvexClient } from 'convex-svelte';
import { BROWSER } from 'esm-env';

export const MAX_STEPS_SYNC = 10;
export const SNAPSHOT_DEBOUNCE_MS = 1000;

export function useTiptapSync(syncApi: SyncApi, id: string, opts?: UseSyncOptions) {
	// console.log('Use tiptap sync with document id: ' + id);
	const convex = useConvexClient();
	console.log(convex);
	const initialStateStore = createInitialStateStore(syncApi, id);

	const isSyncEnabled = writable(true);

	const optimisticUpdate = (
		localQueryStore: OptimisticLocalStore,
		args: { id: string; version: number; content: string }
	) => {
		const existing = localQueryStore.getQuery(syncApi.getSnapshot, { id: args.id });
		console.log('Existing content:' + existing);
		if (!existing?.content) {
			localQueryStore.setQuery(
				syncApi.getSnapshot,
				{ id: args.id },
				{
					version: args.version,
					content: args.content
				}
			);
		}
		const version = localQueryStore.getQuery(syncApi.latestVersion, { id: args.id });
		if (version === null) {
			localQueryStore.setQuery(syncApi.latestVersion, { id: args.id }, args.version);
		}
	};

	// Submit snapshot mutation with optimistic update
	const submitSnapshot = (args: { id: string; version: number; content: string }) =>
		convex.mutation(syncApi.submitSnapshot, args, { optimisticUpdate });

	// Create function (stable reference - no useCallback needed)
	const create = async (content: JSONContent) => {
		console.log('Creating new document', { id });
		await submitSnapshot({
			id,
			version: 1,
			content: JSON.stringify(content)
		});
	};

	const state = derived([initialStateStore], ([$initialState]) => {
		if ($initialState.loading) {
			console.log('$initialState.loading');
			return {
				isLoading: true,
				initialContent: null,
				extension: null
			};
		}

		if (!$initialState.initialContent) {
			console.log('No content found for this document yet');
			return {
				isLoading: false,
				initialContent: null,
				extension: null
			};
		}

		const extension = syncExtension(convex, id, syncApi, $initialState, opts, isSyncEnabled);

		return {
			isLoading: false,
			initialContent: $initialState.initialContent,
			extension
		};
	});

	const isLoading = derived(state, ($s) => $s.isLoading);
	const initialContent = derived(state, ($s) => $s.initialContent);
	const extension = derived(state, ($s) => $s.extension);

	return { isSyncEnabled, isLoading, initialContent, extension, create };
}

export function createInitialStateStore(
	syncApi: SyncApi,
	id: string,
	cacheKeyPrefix?: string
): Writable<InitialState & { loading: boolean }> {
	const store = writable<{
		loading: boolean;
		initialContent: Content | null;
		initialVersion?: number;
	}>({
		loading: true,
		initialContent: null
	});

	const convex = useConvexClient();

	// Try cached state first (will return immediately)
	const cachedState = getCachedState(id, cacheKeyPrefix);
	if (cachedState) {
		console.log('Loaded from cache!');
		store.set({
			loading: false,
			...cachedState
		});
	}

	// Currently unsupproted because convex.onUpdate doesn't have same 'skip' parameter as convex-svelte useQuery
	// So the store will be set first, then a newer version from server will arrive
	// const queryArgs = cachedState ? 'skip' : { id };

	const queryArgs = { id };

	// convex.query(syncApi.getSnapshot, queryArgs).then((result) => {
	// 	console.log('Snapshot received: ', result);

	// 	if (!result) {
	// 		console.log('Document doesnt exist on server');
	// 		store.set({
	// 			loading: false,
	// 			initialContent: null
	// 		});
	// 		return;
	// 	}

	// 	const { content, version } = result;

	// 	if (content === null) {
	// 		store.set({
	// 			loading: false,
	// 			initialContent: null
	// 		});
	// 	} else {
	// 		const parsedContent = JSON.parse(content) as Content;
	// 		store.set({
	// 			loading: false,
	// 			initialContent: parsedContent,
	// 			initialVersion: version
	// 		});
	// 	}
	// });

	return store;
}

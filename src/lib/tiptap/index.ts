import { getCachedState } from './getCachedState.js';
import type { InitialState, UseSyncOptions } from './types.js';
import type { Content } from '@tiptap/core';
import { derived, writable, type Writable } from 'svelte/store';
import { syncExtension } from './syncExtension.js';
import type { SyncApi } from '../client/index.js';
import type { JSONContent } from '@tiptap/core';
import type { ConvexClient, OptimisticLocalStore } from 'convex/browser';
// import { useConvexClient } from 'convex-svelte';

export const MAX_STEPS_SYNC = 10;
export const SNAPSHOT_DEBOUNCE_MS = 1000;

export function useTiptapSync(
	convex: ConvexClient,
	syncApi: SyncApi,
	id: string,
	opts?: UseSyncOptions
) {
	// console.log('Use tiptap sync with document id: ' + id);
	// const convex = useConvexClient();
	const initialStateStore = createInitialStateStore(convex, syncApi, id);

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
			// console.log('$initialState.loading');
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
	convex: ConvexClient,
	syncApi: SyncApi,
	id: string,
	cacheKeyPrefix?: string
): Writable<InitialState & { loading: boolean }> {
	// const convex = useConvexClient();

	const store = writable<{
		loading: boolean;
		initialContent: Content | null;
		initialVersion?: number;
	}>({
		loading: true,
		initialContent: null
	});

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

	convex
		.query(syncApi.getSnapshot, queryArgs)
		.then((result) => {
			// Handle missing document case
			if (!result) {
				store.set({ loading: false, initialContent: null });
				return;
			}

			const { content, version } = result;

			// Handle explicit null content
			if (content === null) {
				store.set({ loading: false, initialContent: null });
				return;
			}

			// Validate content type before parsing
			if (typeof content !== 'string') {
				const errorMsg = `Invalid content type received: ${typeof content}`;
				console.error(errorMsg, { content, version });
				throw new Error(errorMsg); // Propagate to catch block for unified error handling
			}

			try {
				// Safely parse and validate structure
				const parsedContent = JSON.parse(content) as unknown;

				// Optional: Add runtime type validation here if Content has specific structure
				// if (!isValidContent(parsedContent)) throw new Error('Invalid content structure');

				store.set({
					loading: false,
					initialContent: parsedContent as Content, // Assert only after validation
					initialVersion: version
				});
			} catch (parseError) {
				console.error('Content parsing failed:', parseError, { rawContent: content });
				throw new Error(
					`JSON parse error: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`
				);
			}
		})
		.catch((error) => {
			console.error('Snapshot load failed:', error);

			// Unified error state update (covers query errors, type errors, parse errors)
			store.set({
				loading: false,
				initialContent: null
				// Optional: Add error tracking if your store supports it
				// error: error instanceof Error ? error.message : 'Unknown snapshot error'
			});

			// Re-throw if caller needs to handle errors (remove if errors should be fully absorbed)
			// throw error;
		});

	return store;
}

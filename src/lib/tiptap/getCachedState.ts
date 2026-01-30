// getCachedState.ts
import type { Content } from '@tiptap/core';
import type { InitialState } from './types.js';

export function getCachedState(id: string, cacheKeyPrefix?: string): InitialState | undefined {
	// Check if we're in a browser environment before accessing sessionStorage
	if (typeof window === 'undefined' || !window.sessionStorage) {
		return undefined;
	}

	const cacheKey = `${cacheKeyPrefix ?? 'convex-sync'}-${id}`;
	const cache = localStorage.getItem(cacheKey);
	if (cache) {
		try {
			const { content, version, steps } = JSON.parse(cache);
			return {
				initialContent: content as Content,
				initialVersion: Number(version),
				restoredSteps: (steps ?? []) as object[]
			};
		} catch (e) {
			console.warn('Failed to parse cached state', e);
			return undefined;
		}
	}
	return undefined;
}

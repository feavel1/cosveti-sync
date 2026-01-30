import { type AnyExtension, type Editor, Extension } from '@tiptap/core';
import * as collab from '@tiptap/pm/collab';
import { Step } from '@tiptap/pm/transform';
import type { SyncApi } from '../client/index.js';
import type { InitialState, UseSyncOptions } from './types.js';
import { doSync } from './doSync.js';
import type { ConvexClient } from 'convex/browser';
import { SNAPSHOT_DEBOUNCE_MS } from './index.js';
import type { FunctionReference } from 'convex/server';
import { get, type Writable } from 'svelte/store';

export function syncExtension(
	convex: ConvexClient,
	id: string,
	syncApi: SyncApi,
	initialState: InitialState,
	opts?: UseSyncOptions,
	isSyncEnabled?: Writable<boolean>
): AnyExtension {
	const log: typeof console.log = opts?.debug ? console.debug : () => {};
	let snapshotTimer: NodeJS.Timeout | undefined;
	const trySubmitSnapshot = (version: number, content: string) => {
		if (snapshotTimer) {
			clearTimeout(snapshotTimer);
		}
		snapshotTimer = setTimeout(() => {
			void convex
				.mutation(syncApi.submitSnapshot, { id, version, content })
				.catch(opts?.onSyncError); // Changed to string
		}, opts?.snapshotDebounceMs ?? SNAPSHOT_DEBOUNCE_MS);
	};

	let active: boolean = false;
	let pending: { resolve: () => void; reject: () => void; promise: Promise<void> } | undefined;
	// let watch: Watch<number | null> | undefined; // REACT CODE
	let serverVersion: number | null | undefined = undefined;
	let unsubscribe: (() => void) | undefined; // Changed to use onUpdate from convex/browser instead of convex/react

	async function trySync(editor: Editor) {
		// console.log('Called trySync');
		if (serverVersion === undefined) {
			return;
		}
		if (serverVersion && serverVersion > collab.getVersion(editor.state)) {
			clearTimeout(snapshotTimer);
			snapshotTimer = undefined;
		}
		if (active) {
			if (!pending) {
				let resolve = () => {};
				let reject = () => {};
				const promise = new Promise<void>((res, rej) => {
					resolve = res;
					reject = rej;
				});
				pending = { resolve, reject, promise };
			}
			return pending.promise;
		}
		active = true;

		try {
			if (await doSync(editor, convex, syncApi, id, serverVersion, initialState, opts?.debug)) {
				const version = collab.getVersion(editor.state);
				const content = JSON.stringify(editor.state.doc.toJSON());
				localStorage.setItem(
					`convex-sync-${id}`,
					JSON.stringify({
						content: editor.getJSON(),
						version: collab.getVersion(editor.state)
					})
				);
				if (collab.sendableSteps(editor.state)) {
					throw new Error('Synced but still have sendable steps');
				}
				trySubmitSnapshot(version, content);
			}
		} catch (error) {
			if (opts?.onSyncError) {
				opts.onSyncError(error as Error);
			} else {
				throw error;
			}
		} finally {
			active = false;
			if (pending) {
				const { resolve, reject } = pending;
				pending = undefined;
				trySync(editor).then(resolve, reject);
			}
		}
	}

	return Extension.create({
		name: 'convex-sync',
		onDestroy() {
			log('destroying');
			unsubscribe?.();
		},
		onCreate() {
			if (initialState.restoredSteps?.length) {
				// TODO: verify that restoring local steps works
				console.log('Restoring local steps', initialState.restoredSteps);
				const tr = this.editor.state.tr;
				for (const step of initialState.restoredSteps) {
					tr.step(Step.fromJSON(this.editor.schema, step));
				}
				this.editor.view.dispatch(tr);
			}

			unsubscribe = convex.onUpdate(
				syncApi.latestVersion as FunctionReference<'query'>,
				{ id },
				(newVersion) => {
					// 🔑 CRITICAL: Skip *processing* updates when sync is OFF
					// Subscription remains ACTIVE (Convex still tracks changes)

					if (isSyncEnabled && get(isSyncEnabled) == false) {
						console.log('Sync paused: Ignoring incoming version update (still tracking)');
						return;
					}

					console.log('New version received.');
					serverVersion = newVersion;
					void trySync(this.editor);
				},
				opts?.onSyncError
			);

			// void trySync(this.editor);
		},
		onUpdate() {
			// 🔑 SKIP MUTATION IF SYNC IS OFF (zero impact on incoming updates)
			if (isSyncEnabled && get(isSyncEnabled) == false) {
				console.log('Sync enabled: ' + get(isSyncEnabled));
				return; // <-- Single-line guard
			}
			void trySync(this.editor);
		},
		addProseMirrorPlugins() {
			log('Adding collab plugin', {
				version: initialState.initialVersion
			});
			return [
				collab.collab({
					version: initialState.initialVersion
				})
			];
		}
	});
}

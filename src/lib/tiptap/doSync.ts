import { type Editor } from '@tiptap/core';
import * as collab from '@tiptap/pm/collab';
import { Step } from '@tiptap/pm/transform';
import type { SyncApi } from '../client/index.js';
import { receiveSteps } from './reciveSteps.js';
import type { InitialState } from './types.js';
import type { ConvexClient } from 'convex/browser';
import { MAX_STEPS_SYNC } from './index.js';

export async function doSync(
	editor: Editor,
	convex: ConvexClient,
	syncApi: SyncApi,
	id: string,
	serverVersion: number | null,
	initialState: InitialState,
	debug?: boolean
) {
	const log: typeof console.log = debug ? console.debug : () => {};
	if (serverVersion === null) {
		if (initialState.initialVersion != undefined && initialState.initialVersion <= 1) {
			// This is a new document, so we can create it on the server.
			// Note: this should only happen if the initial version is loaded from
			// a local cache. Creating a new document on the client will set the
			// initial version to 1 optimistically.
			log('Syncing new document', { id });
			await convex.mutation(syncApi.submitSnapshot, {
				id,
				version: initialState.initialVersion,
				content: JSON.stringify(initialState.initialContent)
			});
		} else {
			// TODO: Handle deletion gracefully
			throw new Error("Syncing a document that doesn't exist server-side");
		}
	}
	const version = collab.getVersion(editor.state);
	if (serverVersion !== null && serverVersion > version) {
		log('Updating to server version', {
			id,
			version,
			serverVersion
		});
		const steps = await convex.query(syncApi.getSteps, {
			id,
			version
		});
		receiveSteps(
			editor,
			steps.steps.map((step) => Step.fromJSON(editor.schema, JSON.parse(step))),
			steps.clientIds
		);
	}
	let anyChanges = false;
	while (true) {
		const sendable = collab.sendableSteps(editor.state);
		if (!sendable) {
			break;
		}
		const steps = sendable.steps
			.slice(0, MAX_STEPS_SYNC)
			.map((step) => JSON.stringify(step.toJSON()));
		log('Sending steps', { steps, version: sendable.version });
		const result = await convex.mutation(syncApi.submitSteps, {
			id,
			steps,
			version: sendable.version,
			clientId: sendable.clientID
		});
		if (result.status === 'synced') {
			anyChanges = true;
			// We replay the steps locally to avoid refetching them.
			receiveSteps(
				editor,
				steps.map((step) => Step.fromJSON(editor.schema, JSON.parse(step))),
				steps.map(() => sendable.clientID)
			);
			log('Synced', {
				steps,
				version,
				newVersion: collab.getVersion(editor.state)
			});
			continue;
		}
		if (result.status === 'needs-rebase') {
			receiveSteps(
				editor,
				result.steps.map((step) => Step.fromJSON(editor.schema, JSON.parse(step))),
				result.clientIds
			);
			log('Rebased', {
				steps,
				newVersion: collab.getVersion(editor.state)
			});
		}
	}
	return anyChanges;
}

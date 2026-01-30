import { TiptapSyncClient } from '../lib/client/index.js';
import { components } from './_generated/api.js';

const tiptapSyncSvelte = new TiptapSyncClient(components.tiptapSyncSvelte);

export const { getSnapshot, submitSnapshot, latestVersion, getSteps, submitSteps } =
	tiptapSyncSvelte.syncApi();

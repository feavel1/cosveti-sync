import { TiptapSyncClient } from '../lib/client/index.js';
import { components } from './_generated/api.js';

const tiptapSync = new TiptapSyncClient(components.tiptapSync);

export const { getSnapshot, submitSnapshot, latestVersion, getSteps, submitSteps } =
	tiptapSync.syncApi();

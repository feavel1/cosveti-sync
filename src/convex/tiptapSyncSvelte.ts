import { TiptapSyncSvelte } from '../lib/client/index.js';
import { components } from './_generated/api.js';

const tiptapSyncSvelte = new TiptapSyncSvelte(components.tiptapSyncSvelte);
export const { getSnapshot, submitSnapshot, latestVersion, getSteps, submitSteps } =
	tiptapSyncSvelte.syncApi();

import { defineApp } from 'convex/server';

import tiptapSyncSvelte from '../lib/component/convex.config.js';

const app = defineApp();

app.use(tiptapSyncSvelte);

export default app;

import { defineApp } from 'convex/server';

import { tiptapSyncConfig } from '../lib/component/convex.config.js';

const app = defineApp();

app.use(tiptapSyncConfig);

export default app;

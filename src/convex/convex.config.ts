import { defineApp } from 'convex/server';

import tiptapSync from '../lib/component/convex.config.js';

const app = defineApp();

app.use(tiptapSync);

export default app;

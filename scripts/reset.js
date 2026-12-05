import { createDriftStore } from '../src/drift.js';
import { createSynthesisStore } from '../src/synthesisStore.js';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const store = createSynthesisStore(ROOT);
const driftStore = createDriftStore(ROOT);
const doc = await store.reset();
driftStore.reset();
console.log(`Reset ${store.filePath} and ${driftStore.filePath} (keep_count=${doc.frontmatter.keep_count})`);

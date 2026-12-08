import { defineConfig } from 'vite';
import { standIn } from './dev/stand-in.js';

// `npm run dev:live` puts a stand-in for the live app's server in front of the page (dev/stand-in.js); nothing else changes.
export default defineConfig(({ mode }) => ({ plugins: mode === 'live' ? [standIn()] : [] }));

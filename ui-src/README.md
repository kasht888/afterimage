# afterimage

The Drift screen from Figma, floating in a 3D starfield, with Cosmos to see every thought from outside.

```bash
npm install          # once
npm run dev:soft     # work on it at http://localhost:5176, in the soft look (navy-black sky, dimmer stars)
npm run dev          # the original look, at http://localhost:5174
npm run dev:live     # against a stand-in for the live app's server, at http://localhost:5177 (dev/stand-in.js)
npm test             # checks the map between thoughts, and the trail
npm run build:soft   # makes dist-soft/, the soft look to put online
npm run build        # makes dist/, the original look
npm run preview      # try dist/ at http://localhost:5175
```

Requires Node.js 20.19+ or 22.12+ (for Vite).

`dist/` is plain files, so any static host will do. File names in `dist/assets` change whenever their contents do, so
let browsers keep them for good (`Cache-Control: public, max-age=31536000, immutable`), but not `index.html`.

```
js/traces.js   the thoughts, their stars in Cosmos, and what each is connected to in Drift
js/server.js   with window.__AI written into the page (the live app's server): its thoughts, links and calls; context.md has the rest
js/app.js      buttons, keys, mouse, trackpad and touch
js/keep.js     the Keep page, and saving what you write (in this browser's localStorage, nowhere else)
js/trail.js    the trail: the thoughts you have passed through, as a constellation
js/space.js    the starfield, the cluster seen from Cosmos, and the camera (three.js); loads after the words
assets/fonts   only the weights the page uses, with all Western European letters
```

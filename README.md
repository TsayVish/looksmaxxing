# Facet

Facial proportion analysis that runs entirely in the browser. Upload or take one front photo, get 18 measured proportions with typical ranges and plain-language readings, then a phased, non-surgical plan built from your results and goals.

## Run it

There is nothing to install. The app is static files, but it uses ES modules, so it has to be served over HTTP (opening `index.html` directly won't work).

```bash
npm start                      # serves on http://localhost:3000
# or
python3 -m http.server 3000    # if you'd rather not use npm
```

Open http://localhost:3000. The camera works on `localhost` and on any HTTPS host.

The first analysis downloads the MediaPipe face landmark model (about 4 MB, from jsDelivr and Google's model storage). After that it is cached by the browser. Photos never leave the device.

To deploy, upload the folder to any static host (Netlify, Vercel, GitHub Pages, Cloudflare Pages, S3).

## How it works

| Step | File |
| --- | --- |
| Landmark model, topology and indices | `js/lib/landmarks.js` |
| Roll correction, 18 measurements, ranges, photo checks | `js/lib/metrics.js` |
| Method library (41 non-surgical steps, tagged by metric and goal) | `js/lib/methods.js` |
| Plan scoring and phasing | `js/lib/plan.js` |
| SVG tracings, measurement marks, crops | `js/lib/draw.js` |
| Local storage of scans | `js/lib/store.js` |
| Synthetic face for the hero and sample report | `js/lib/demo.js` |
| Screens | `js/views/*.js` |
| Design system | `css/styles.css` |

Routing is hash-based (`#/`, `#/start`, `#/capture`, `#/analyzing`, `#/report/:id`, `#/plan/:id`, `#/progress`, `#/sample`).

### Measurements

All are ratios between distances on the same face, measured after levelling the face to the pupil line, so they are independent of photo size: facial thirds (upper is estimated because the mesh stops below the hairline), width-to-height ratio, face length to width, eye width to face fifth, midface ratio, eye spacing, inner eye gap, canthal tilt, eye openness, brow height, nose width to eye gap, mouth to nose width, mouth width to pupils, lower to upper lip, chin to philtrum, jaw to cheekbone width and bilateral symmetry.

Typical ranges in `RANGES` (top of `metrics.js`) are population approximations from photo-based anthropometry, split by sex where they differ. Tune them there.

### Plan

Each method in `methods.js` lists the goals and measurements (optionally with a direction) it addresses. `buildPlan` scores methods by goal matches and by how far related measurements sit from range, penalises anything above the user's effort or budget, then picks the top items per phase, at most two per category.

## Privacy

- Detection runs in the browser via WebAssembly or WebGL.
- Scans (a downscaled JPEG and the landmark coordinates) are saved in `localStorage` only. Measurements are recomputed from landmarks on load.
- No analytics, accounts or network calls besides fonts and the one-time model download.

## Ideas for next versions

- Profile photo support (chin projection, jaw angle, nasolabial angle)
- Accounts and sync, payments (Stripe) and a care-team chat
- Port to Next.js + TypeScript if you need server features; the `lib/` modules carry over unchanged
- Ancestry-adjusted ranges, once there is a sourced reference dataset

## Disclaimer

Facet is not a medical service. Measurements from a single photo are affected by lens distance, angle, lighting and expression. Ranges describe what is common, not what is ideal.

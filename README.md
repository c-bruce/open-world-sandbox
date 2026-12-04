# Open World Sandbox

Real-time physics simulations (sims) in raw WebGPU, with ideas from open-world games. Each sim
runs on the GPU in a shared default scene:

- an analytic golden-hour sky, an infinite ground grid and a sun with soft shadows
- HDR rendering with AgX tone mapping
- orbit controls, parameter controls from the schema and a performance overlay

This repository is for a blog series: _link coming soon_.

<!-- TODO: link the series after the first post is published. -->

To learn how the sandbox works, read [ARCHITECTURE.md](ARCHITECTURE.md).

## Run the sandbox

You must have Node 24 (see `.nvmrc`) and a browser with WebGPU.

```sh
nvm use
npm install
npm run dev
```

Open the URL that the command shows.

| Script              | Result                                                                |
| ------------------- | --------------------------------------------------------------------- |
| `npm run dev`       | Vite dev server                                                       |
| `npm run build`     | Type-check and build to `dist/` (served under `/open-world-sandbox/`) |
| `npm run preview`   | Serve the production build on your computer                           |
| `npm run check`     | Type-check, lint, format check, tests and boundary rules              |
| `npm run depcruise` | Module boundary rules only                                            |

## Controls

| Action              | Input                                      |
| ------------------- | ------------------------------------------ |
| Orbit               | Drag                                       |
| Pan                 | Right-drag, Shift-drag or two fingers      |
| Zoom                | Scroll or pinch                            |
| Performance overlay | <kbd>`</kbd> (shows and hides the overlay) |

## URL format

The URL tells which sim you see:

```
#/<simId>?perf=1&p=<params>
```

`p` is base64url-encoded JSON. It holds only the parameters that are different from their
defaults. To share a sim with the same parameters and overlay state, copy the URL. If a value is
not valid, the sandbox uses the default.

## Browser support

The primary targets are recent desktop Chrome and Edge. Other browsers with WebGPU can work, but
we do not test them. A browser without WebGPU shows a screen that tells why the sandbox cannot
start.

The GPU pass timings in the overlay need the `timestamp-query` feature. A browser can make these
timings less accurate. To get accurate timings, enable the WebGPU developer features
(`chrome://flags/#enable-webgpu-developer-features`).

## Deployment

`.github/workflows/deploy.yml` runs `npm ci`, `npm run check` and `npm run build` on each push and
each pull request. On a push to `main`, it deploys `dist/` to GitHub Pages. For deployment, set
the Pages source of the repository to **GitHub Actions** (Settings → Pages → Build and
deployment).

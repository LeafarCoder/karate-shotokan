# Karate Shotokan · Kihon 3D

Interactive 3D Shotokan karate practice, with kihon techniques (stances, punches, blocks, and kicks) and a step-by-step Heian Shodan kata. The interface and explanations are in European Portuguese, with Japanese names, pronunciation guides, and optional speech synthesis.

## Run locally

Use Node.js **24.22+** (or 22.23+). The Cloudflare CLI requires a recent supported Node release.

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:8000>. Override the port with `PORT=8080 npm run dev`.

The app uses native JavaScript modules and has no frontend build step or runtime npm dependencies. Serve `public/` over HTTP; opening `index.html` through `file://` does not support its module imports reliably. Three.js r128 and Google Fonts are loaded from their existing CDNs, so internet access is required. Japanese speech depends on the voices installed on the visitor's device.

## Project structure

```text
public/
  index.html                Page structure and controls
  css/styles.css            Theme tokens, layout, and responsive styles
  js/
    app.js                  Application state, playback loop, UI, and speech
    pronunciation.js        Japanese kana → Portuguese pronunciation guide
    core/
      math.js               Vector and interpolation helpers
      poses.js              Body dimensions, pose helpers, mirroring
      kinematics.js         Joint solver and limb/body clearance
      techniques.js         Stances and kihon keyframe sequences
      animation.js          Timing, easing, and sequence evaluation
      kata.js               Heian Shodan choreography and keyframes
    data/
      techniques.js         Technique descriptions and glossary
      kata.js               Kata explanations and Japanese counting
    scene/
      index.js              Scene, lighting, camera, markers, and themes
      character.js          Character geometry and pose rendering
      environments.js       Empty stage, dojo, nature, and beach
cloudflare.config.ts        Cloudflare assets-only Worker settings
tools/
  serve.mjs                 Local development server
  check-syntax.mjs          JavaScript syntax validation
  check-kinematics.mjs      Numerical animation checks
```

The animation core is independent of the DOM and Three.js. Scene factories receive their dependencies explicitly; the scene reads active strike/hikite roles through a callback. Character appearance can be developed in `scene/character.js` without changing the pose solver.

### Animation conventions

- The character faces +Z; its left side is +X. Distances are in metres.
- Positive `yaw` turns toward the character's left.
- Hands authored with `W(...)` use a forward-facing world frame; `H(...)` uses the torso frame.
- `mirror` mirrors resolved poses; `mirrorIn` mirrors authored pose inputs.
- The current knee/elbow hinge logic and body-clearance behavior are preserved from the original artifact. This refactor does not add a full anatomical or muscle simulation.

To add a technique, define its keyframe sequence in `core/techniques.js` and its display information in `data/techniques.js`. To add a kata, follow `HEIAN_MOVES` / `buildHeian()` in `core/kata.js`, then add its descriptions and UI selection.

## Checks

```sh
npm run check
npm test
npm run format:check
npm run deploy:check
```

The kinematics check samples 93 sequences, covering both sides, supported levels, and Heian Shodan, and fails on excessive elbow/knee jumps or unreachable limb targets. It also reports minimum foot spacing for failing sequences; foot spacing is not currently a pass/fail criterion.

`npm run deploy:check` validates an assets-only Cloudflare deployment without publishing. `npm run format` formats source files. GitHub Actions runs syntax, kinematics, formatting, and deployment dry-run checks on pushes and pull requests.

## Deploy on Cloudflare

The configured target is **Workers Static Assets**, serving only `public/`. There is no backend, database, build step, or secret in the client. Cloudflare currently serves static asset requests free of charge; dynamic Worker execution has separate limits and pricing. See [static asset billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).

### Deploy from your terminal

```sh
npm ci
npx cf auth login
npm run deploy:check
npm run deploy
```

Select the intended Cloudflare account during sign-in. Deployment publishes the `karate-shotokan` Worker and prints its `workers.dev` URL. No site is deployed merely by cloning this repository or running the dry run. The Cloudflare CLI is pinned in `package-lock.json`; it is a release candidate.

### Deploy automatically from GitHub

In Cloudflare **Workers & Pages**, create a Worker and connect [LeafarCoder/karate-shotokan](https://github.com/LeafarCoder/karate-shotokan). Use these build settings:

| Setting           | Value                                                |
| ----------------- | ---------------------------------------------------- |
| Production branch | `main`                                               |
| Root directory    | Repository root                                      |
| Build command     | `npm run check && npm test`                          |
| Deploy command    | `npm run deploy`                                     |
| Node version      | A supported release, e.g. `24.22.0` or newer Node 24 |

Dependencies are installed from the lockfile. Change the default deploy command to `npm run deploy` so it uses this project's `cf` configuration. Clear any separate non-production branch deploy command unless you configure a preview workflow. See [Cloudflare Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/) and [cf static directory deployment](https://developers.cloudflare.com/cf/projects/#deploy-a-static-assets-directory).

If you prefer **Cloudflare Pages**, the same `public/` folder can be deployed there: framework preset **None**, no build command, output directory **public**. The Worker configuration is only used by `npm run deploy`.

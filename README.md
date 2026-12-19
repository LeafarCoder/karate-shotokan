# Embusen · Shotokan em movimento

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
      character.js          Load MPFB, switch models, handle fallback/retry
      character-legacy.js   Original geometry, preserved for compatibility
      character-mpfb.js     Retarget poses to the imported MPFB skeleton
      mpfb-arm-fit.js       Fit arms around the imported clothed torso
      mpfb-hands.js         Open hands and calibrated karate fist
      environments.js       Dojo, Ferroviários, nature, beach, volcano, and snowy sanctuary
tools/
  serve.mjs                 Local development server
  check-syntax.mjs          JavaScript syntax validation
  check-kinematics.mjs      Numerical animation checks
```

The animation core is independent of the DOM and Three.js. Scene factories receive their dependencies explicitly; the scene reads active strike/hikite roles through a callback. The MPFB appearance is authored in Blender and exported to `public/models/mpfb-human.glb`. The retargeting adapter lives in `scene/character-mpfb.js`.

### Animation conventions

- The character faces +Z; its left side is +X. Distances are in metres.
- Positive `yaw` turns toward the character's left.
- Hands authored with `W(...)` use a forward-facing world frame; `H(...)` uses the torso frame.
- `mirror` mirrors resolved poses; `mirrorIn` mirrors authored pose inputs.
- The current knee/elbow hinge logic and body-clearance behavior are preserved from the original artifact. This refactor does not add a full anatomical or muscle simulation.

To add a technique, define its keyframe sequence in `core/techniques.js` and its display information in `data/techniques.js`. To add a kata, follow `HEIAN_MOVES` / `buildHeian()` in `core/kata.js`, then add its descriptions and UI selection.

## Practice views

Open **Cenário** to choose a setting. The app remembers your choice on this device. The scenery stays animated while you practise, including when you pause a technique or kata.

Scroll or pinch to zoom. Outdoors, you can zoom out to see three times as much width at the practice area. Tilt the camera down for a bird’s-eye view.

Use **Câmara → Repor vista** or press **0** to stop orbiting, clear the pan and restore the initial angle and zoom around the current movement. This keeps the current step and playback speed.

## Character models

On localhost, **Definições → Modelo** switches between Figura (the default), Humano, Kento, Karate and **Sensei** without restarting playback. The model selector is local to development. The public app still starts with Figura.

### Sensei preview

Run `npm run dev` and open [Sensei](http://127.0.0.1:8000/?model=sensei). The optional `model=sensei` parameter works alongside `kata=heian-nidan` and the other kata links. Figura remains visible while the selected model loads and is the fallback on a failed request.

The development server includes all four GLBs and their metadata (about 61 MiB) in the local offline cache. After the service worker finishes installing, you can switch models even with the server stopped. If a previously cached page only shows Figura, start `npm run dev` and reload the local URL to update the cache. Production excludes these files from the offline download.

Sensei reuses the Karate prototype’s MPFB anatomy and 65-bone rig. The new uniform has a wrap jacket, raised lapels, lined cuffs, a stitched black belt and an original sunrise emblem. The 3D head has a finer facial mesh, a detailed skin texture, eye reflections and tapered strands over a swept hair cap. The viewer blends the new texture into the original skin and hair in the head’s bind pose. The existing joint solver, hand poses, foot articulation and playback timing are shared.

The jacket hangs from the obi. Eight Blender shape keys describe folds at the hips, shoulders, elbows and knees. The viewer measures slack around each sleeve and forms pleats where the arm compresses the cloth. The shoulder folds and turned cuffs follow the arm through a strike and settle under gravity. The jacket gives at the ribs when the arm pulls back. The hem responds to the moving trousers, and each belt tail follows a separate curve over the jacket and thigh. The viewer also matches skin colour across the jaw, throat and chest.

The trouser legs follow curved paths through the hips and knees. On a high kick, the fabric compresses on the inside of the bend and the cuffs trail the feet. The cloth uses a shared cotton twill texture with stitched seams. These effects run in the viewer. Standalone GLB viewers only show the authored mesh and materials.

Run `npm run test:sensei-cloth` to check the skinned and folded triangles at 60 samples per second for all five jōdan kicks, gyaku-zuki, age-uke and shutō-uke on both sides, plus elevated kicks in the Heian kata. It checks both trouser legs for self-intersection, the trousers against the jacket and belt, loose belt ends against the jacket, the forearm sections of the sleeves against the upper arms and torso, and the cuffs against exposed forearms and hands. The waist wraps and knot touch the jacket by design. The checks cover selected contact pairs and sampled motions. Other folds and playback transitions can still intersect.

To regenerate from the checked-in prototype in Blender 5.3, run

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 \
  --python tools/build-sensei.py -- --save-source
node_modules/.bin/prettier --write public/models/sensei.json
node tools/check-karate-model.mjs --sensei
```

The optional `--save-source` writes an editable copy to `artifacts/sensei.blend`. The test compares every bone’s world matrix against the original Karate model for sampled kihon, mirrored poses and all five animated Heian kata. It also checks garment connectivity, skin weights, fold activation, belt hang, sleeve settling after a punch and jacket and trouser hems settling during a high front kick.

### Humano (MPFB)

MPFB uses an authored, textured human mesh and a 53-bone `game_engine` skeleton, including finger bones. It is generated from **MPFB 2.0.18** and the free MakeHuman system assets, and exported as GLB. The runtime adapter maps our existing solved joint positions to the imported bones and poses the finger chains as open hands or a tucked karate fist, with the thumb outside the folded fingers. It preserves the native spine curvature, fits arms around a clothed torso envelope, and uses a shared elbow bend plane to avoid twisting the skin thin. It adds no muscle simulation and does not change the underlying pose solver. Age-uke and Choku-zuki share shoulder, elbow, and forearm rotation paths across both renderers.

Humano wears a T-shirt and trousers. Figura retains the colored limb highlights. The imported models use their own materials, with the target marker indicating the strike position. All models are served from `public/models/` and reuse loaded assets. The matching Three.js r128 GLTFLoader is vendored under `public/vendor/three/` with its MIT license.

### Regenerate or edit the MPFB character

Install Blender and download the official [MPFB extension](https://extensions.blender.org/add-ons/mpfb/) and [MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html). Extract the extension so its parent directory contains `mpfb/__init__.py`, and extract the assets into a directory containing `skins`, `hair`, `clothes`, etc. Run:

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
  --python-exit-code 1 --python tools/build-mpfb.py -- \
  --addon /path/to/unpacked-addon-parent \
  --assets /path/to/system-assets \
  --output "$PWD/public/models" \
  --source "$PWD/artifacts/mpfb-human.blend"
```

This produces the self-contained runtime GLB, bind-pose metadata JSON, and optionally an editable Blender source with packed textures. The script runs the unpacked MPFB extension in an isolated temporary environment without installing it or saving Blender preferences. It was run successfully with Blender 5.3.1. Install MPFB through Blender's Extensions preferences to use its modeling panels interactively.

The local `artifacts/` folder is ignored by Git and excluded from deployment. The runtime assets are CC0; see [THIRD_PARTY.md](THIRD_PARTY.md) for sources. After regeneration, run the formatting and animation checks below.

## Checks

```sh
npm run check
npm test
npm run format:check
npm run deploy:check
```

The kinematics check samples 93 sequences, covering both sides, supported levels, and Heian Shodan, and fails on excessive elbow/knee jumps or unreachable limb targets. It also reports minimum foot spacing for failing sequences; foot spacing is not currently a pass/fail criterion.

The character check uses the matching Three.js r128 development dependency to validate both renderers across the techniques and kata. It checks 1,127 sampled poses, finite bone and skinned-vertex transforms, matching joint anchors, native spine curvature, fingertip clearance, actual elbow skin width, model reuse, unchanged input poses, load failure/retry, and a transform fingerprint captured from the original legacy renderer. A dense MPFB motion check covers 68,251 samples across 93 sequences for forearm/torso clearance, limb lengths, and elbow continuity. Age-uke and Choku-zuki also have angular-step checks on both characters through the loop restart. These checks use a conservative torso envelope rather than full mesh collision or cloth physics. The production site continues to use its existing CDN dependency.

`npm run deploy:check` validates the Pages API request without publishing; it does not upload or validate local assets. `npm run format` formats source files. GitHub Actions runs syntax, kinematics, formatting, and deployment dry-run checks on pushes and pull requests.

## Deploy on Cloudflare Pages

The deployment target is **Cloudflare Pages**, serving `public/`. There is no backend, database, frontend build step, or secret in the client. The production address is <https://karate-shotokan.pages.dev>.

### Connect GitHub to Pages

In Cloudflare **Workers & Pages**, select **Create application**, then **Continue to Pages**. Connect [LeafarCoder/karate-shotokan](https://github.com/LeafarCoder/karate-shotokan) with these settings:

| Setting                | Value                       |
| ---------------------- | --------------------------- |
| Project name           | `karate-shotokan`           |
| Production branch      | `main`                      |
| Framework preset       | None                        |
| Root directory         | Repository root             |
| Build command          | `npm run check && npm test` |
| Build output directory | `public`                    |

Pages installs dependencies from the lockfile and publishes automatically on pushes to `main`. Other branches receive preview deployments. There is no separate deploy command in the Pages build settings. Use a Node version matching `.nvmrc`.

The Git-connected **Pages** project is configured for this repository. The former `karate-shotokan` Worker has been removed.

### Trigger a deployment from your terminal

After creating the Git-connected Pages project:

```sh
npm ci
npx cf auth login
npm run deploy:check
npm run deploy
```

`npm run deploy` asks Pages to build the latest **pushed commit on `main`**. It does not upload local files or uncommitted changes. The Cloudflare CLI is pinned in `package-lock.json`; it is a release candidate. A Cloudflare sign-in or API token with Pages permissions is required.

The former Workers configuration has been removed. See [Pages Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/).

### Instalar no telemóvel

A app é uma PWA: publica `public/` num endereço HTTPS. Em Android, usa
a opção de instalação do navegador.
No iPhone, abre no Safari e escolhe **Partilhar → Adicionar ao ecrã principal**,
com **Abrir como aplicação** ativo. O ícone abre a app sem a barra do navegador.

A interface e a figura simples ficam disponíveis sem ligação após a primeira
visita e a conclusão da cache. O modelo humano, gravações de voz, fontes externas
e vídeos continuam a precisar de internet. Ao abrir ou regressar à app com ligação,
é procurada uma atualização. A nova versão só entra depois de todos os ficheiros
da interface estarem em cache; a app recarrega automaticamente uma vez, mantendo
as preferências guardadas. Não é necessário limpar a cache. Uma atualização pode
reiniciar o exercício em curso.

Depois de alterar os ficheiros públicos, executa `npm run pwa:build` para atualizar
os ícones e a lista versionada de ficheiros. `npm test` verifica essa lista.

### Kento experimental character

On localhost, select **Definições → Modelo → Kento · Teste** to try Bazsi1986's rigged karate
character. It loads independently and uses the existing techniques and kata.
Figura remains the default; Humano remains available. The character is CC BY 4.0,
with visible attribution in Settings and full provenance in `THIRD_PARTY.md`.

Original downloads: `references/kento/kento-original.glb` and
`references/kento/kento-push-up.zip` (contains the original FBX and textures).
Prepared runtime files: `public/models/kento.glb` and `public/models/kento.json`.
To regenerate, run Blender in background mode with `--python tools/build-kento.py`,
then run Prettier on the JSON, `npm run pwa:build`, and `node tools/check-kento.mjs`.
The preparation restores the upright bind pose, maps 52 Mixamo deform bones plus
the root, removes editing controls and the source push-up clip, and calibrates
distal finger lengths. Clothing weights and textures remain from the artist.

## App identity

Embusen uses the approved punching-karateka mark. Its production source and concept sheet live in `assets/branding/`; `npm run pwa:build` regenerates the favicon, Apple touch icon, standard app icons and the padded maskable icon. Existing `kihon3d.*` preference keys and the web-manifest ID remain stable so returning users keep their settings and installed app.

## Study library

Choose **Biblioteca de treino** in the explanation panel to open
`library.html` in a separate tab, preserving the 3D session. It contains 207
searchable Japanese terms with Portuguese explanations and reading guides,
24 attributed practice video links, a grouped catalogue of 26 kata and dojo
notes. Five Heian entries have animation; the other 21 have video references. Search supports Japanese script, Portuguese, macrons and common
spelling variants. The library works offline after the shell cache completes;
YouTube videos need internet. New study terms have written reading guides;
the player's existing recorded pronunciation remains unchanged.

See [the karate.dev research](docs/karate-dev-research.md) for source quality,
reuse boundaries and recommended animation-review work. Run
`npm run test:library` for focused data/search checks; it is also part of
`npm test`. Rebuild the shell with `node tools/build-pwa.mjs` after editing it.

The **Kata** chooser groups the collection by family and labels each entry
**Animação 3D** or **Referências**. Reference-only selections pause the current
demonstration and open their Japanese name, reading guide and demonstration links
in the right panel. Returning to training preserves the selected animation and
movement. The chooser does not send visitors to the separate study library.
No additional 3D choreography is claimed for reference-only kata.

The five Colorado Karate Club Heian videos now supply 148 additional snapshots
(117 main count anchors and 31 phase samples). Choose **Colorado Karate Club** in
the movement reference gallery. Review details and limitations are in
[the Heian review](docs/karate-dev-heian-review.md).

The stage **Kata** chooser shows all six families as a flat list, then opens the
specific kata in an adjacent panel. The path switch remains in the movement
controls, behind the settings button beside the kata title. That popup also
contains counting, kiai and floating-reference switches. Keyboard users can enter the second panel with Right/Enter and return
with Left/Escape. Both panels remain aligned on phones.

During the opening declaration (or when pressing the kata-name speaker), the
Japanese kata name appears using the stage callout effect. Dedicated feminine
and masculine announcement recordings are firmer than study pronunciation. The
recorded male kiai is used for both voice selections. It is four semitones lower,
retaining its short duration. Counting and kiai use independent players; counting briefly
lowers in volume while kiai sounds. Space resumes playback from a selected
movement; Enter selects the focused movement. Regenerate
announcements with `tools/prepare-kata-announcements.py` in the same Kokoro
model environment as the other speech assets.

After regenerating the female study clips, run `node tools/prepare-opening-yoi.mjs`.
It trims silence and uses pitch-preserving tempo adjustment so the opening yōi
fits before the first count without raising the female voice's pitch.

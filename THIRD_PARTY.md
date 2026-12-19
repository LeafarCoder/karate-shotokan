# Third-party assets

## Dojo portrait

`public/images/dojo/founder.png` is the photograph supplied by the user for the dojo founder display, preserved without alteration. The Ferroviários scene reuses the same photograph in a smaller framed display between two windows, with its own nameplate. No additional license information was supplied with the image.

The nameplate beneath the photograph is rendered separately as “Gichin Funakoshi”; see the [Japan Karate Association biography](https://www.jka.or.jp/en/about-jka/supreme-master-funakoshi-gichin/).

## MPFB human and MakeHuman system assets

The runtime character in `public/models/mpfb-human.glb` is generated with MPFB 2.0.18 from the MakeHuman human mesh, targets, game_engine rig and weights, and these MakeHuman system assets:

- `young_caucasian_male` skin
- `high-poly` eyes / brown eye material
- `eyebrow001`, `eyelashes01`, `teeth_base`
- `short01` hair
- `male_casualsuit06` T-shirt and trousers (recolored as neutral training wear)

These core assets are released under **CC0 1.0 Universal**. The resulting mesh, rig, textures, and exported metadata may be used and redistributed under CC0. Source asset headers credit Data Collection AB, Joel Palmius, and Jonas Hauquier. No third-party community clothing is included.

- [Official asset license explanation](https://static.makehumancommunity.org/about/license.html)
- [MPFB license and output policy](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md)
- [Official MPFB extension](https://extensions.blender.org/add-ons/mpfb/)
- [Official system asset pack](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html)
- [CC0 1.0 legal text](https://creativecommons.org/publicdomain/zero/1.0/legalcode)

MPFB's program code is GPL-3.0-or-later. That code is external authoring tooling and is not included in the deployed site; the generated assets have the separate CC0 license above.

## Three.js GLTFLoader

`public/vendor/three/GLTFLoader.js` is the unmodified loader from the Three.js 0.128.0 npm package. Its MIT license is included in `public/vendor/three/LICENSE.txt`.

The application continues to load the matching Three.js runtime from its existing CDN URL.

## Japanese pronunciation audio

The hashed MP3 files in `public/audio/ja/` contain synthesized Japanese pronunciation generated with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), voices `jf_alpha` (feminine) and `jm_kumo` (masculine). The model and voice weights are Apache-2.0 licensed. The model weights and inference dependencies are authoring tools and are not shipped with the website. `tools/generate-pronunciation.py` documents regeneration.

The masculine pronunciation clips in `public/audio/ja/male/` are generated with
Kokoro's Japanese `jm_kumo` preset. The upstream [voice catalogue](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md)
credits the [Koniwa Kumonoito source](https://github.com/koniwa/koniwa/blob/master/source/tnc/tnc__kumonoito.txt).
Regenerate them with `python tools/generate-pronunciation.py --voice jm_kumo`.

## Recorded kiai

`public/audio/ja/kiai-short.mp3` is the first single shout from [“Kung Fu Yell.aif” by oldedgar](https://freesound.org/people/oldedgar/sounds/97977/), released under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). The high-quality MP3 preview was trimmed, filtered below 70 Hz, volume-normalized, and given short fades. The call is time-compressed to about 0.6 seconds and lowered by four semitones, with independent tempo compensation preserving the short burst. `tools/prepare-kiai.py` documents the source URL and exact processing.

## Lucide icons

All interface icons are from [Lucide](https://lucide.dev/), distributed by the
`lucide-static` npm package under the ISC license. `tools/build-icons.mjs` vendors
only the icons used by this application into `public/js/icons.js`; regenerate them
with `npm run icons:build`. The full license is in `public/vendor/lucide/LICENSE`.

## Kata reference images

`public/references/` contains 953 selected preview stills from the 26 YouTube
videos catalogued in `references/kata/*/manifest.json`. Each public collection's
`index.json` retains the channel, video title, original URL, exact timestamp and
frame number. The app displays attribution and timestamped links beside images.
The floating window uses the same selected video as the gallery. These stills
remain the work of their respective video creators; they are not app-authored
illustrations. Centred SVG viewports add framing margin without altering pixels
or mirroring the source. Full source frames and research videos are not deployed.

## Beach ambience

The beach plays a short excerpt of Sonothèque ADVL’s European herring gull flight calls, recorded in Normandy. The excerpt is filtered, normalized, and faded for mixing with the surf. [Original recording (XC707075), CC0 1.0](https://commons.wikimedia.org/wiki/File:XC707075_-_European_Herring_Gull_-_Larus_argentatus.mp3)

## Kento test character

[Kento Push up](https://sketchfab.com/3d-models/kento-push-up-40461cd5285c47f5b1441c8d6c17fc33)
by [Bazsi1986](https://sketchfab.com/Bazsi1986), licensed under
[Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
The original FBX archive and GLB are preserved in `references/kento/`.
`tools/build-kento.py` prepares `public/models/kento.glb` and its bind metadata:
restores the upright bind pose, maps Mixamo deform bones, removes unused editor
controls and the push-up clip, normalizes stature, and exports a browser asset.
The runtime reuses the app's karate choreography. Visible attribution appears
when Kento is selected in Settings.

## Own karate prototype

The anatomy, face, hair and base rig in `karate-prototype.glb` reuse the CC0
MPFB assets documented above. The connected jacket and trousers adapt the CC0
MakeHuman `male_casualsuit06` source topology, with welded seams, extended sleeves,
reshaped neckline and hems. The belt is authored locally. The source rig adds
12 authored forearm twist deformers to the 53 MPFB base bones. These are built by
`tools/build-karate-model.py` and `tools/karate_garment.py`. The editable source and development
limitations are in `assets/characters/karate/`. No CGTrader or Sketchfab female
character geometry is used in this prototype.

## karate.dev study references

The study library links to 24 practice videos and all 26 kata demonstrations
selected on [karate.dev](https://karate.dev/) and the
[Kashun technique portal](https://mitglieder.kashun.de/technik-portal/). Credits
distinguish Colorado Karate Club, Soon Pretorius and Kashun Kampfsport. Video IDs, discovery pages and credits are retained in
`public/js/data/practice-videos.js` and `public/js/data/kata-library.js`. Practice and non-Heian references use external YouTube links. The follow-up
Heian review adds 148 attributed stills from Colorado Karate Club, with original
URLs, native frame times and source metadata retained. Full video files and
transcripts are not deployed. The stills are not claimed as openly licensed or
app-authored; see `docs/karate-dev-heian-review.md`.

The expanded study vocabulary uses original Portuguese explanations and reuses
existing Embusen definitions. The glossary structure was informed by karate.dev;
terminology and class notes were cross-checked with
[SKA](https://sandiego.ska.org/shotokan-vocabulary/),
[SKIF](https://www.skifworld.com/SKIF-Important-Points.php),
[JKA](https://www.jka.or.jp/en/faq-en/) and
[ISKF](https://www.iskf.com/dojokun.html). No open reuse licence was established
for karate.dev's prose or embedded media. The inspection scope, exclusions and
future reference-review work are recorded in `docs/karate-dev-research.md`.

## Kata declaration recordings

`public/audio/ja/announcements/` and `public/audio/ja/male/announcements/`
contain dedicated versions of the five Heian names, generated with the same
Kokoro-82M Japanese voices documented above. `tools/prepare-kata-announcements.py`
uses an emphatic sentence ending, a firmer speaking pace, restrained presence EQ
and compression. Ordinary vocabulary recordings remain separate. These are
synthesised spoken declarations, not recordings of an instructor or kiai.

## Ferroviários do Barreiro crest

`public/images/ferroviarios/club-crest.png` is the unmodified 512 × 512 transparent club crest from the [official Grupo Desportivo dos Ferroviários do Barreiro website](https://ferroviariosdobarreiro.pt/), downloaded on 11 December 2026 at the user's request to reproduce the emblem above the dojo stage.

- Original image: <https://ferroviariosdobarreiro.pt/wp-content/uploads/2024/07/cropped-cropped-logo-gdfb.png>
- Copyright/trademark belongs to the club; no open licence is stated. Included as an identifying emblem for this reconstruction, without implying endorsement.

## Ferroviários do Barreiro karate chart

`public/images/ferroviarios/karate-chart.png` is the user's supplied photo of the framed karate technique chart near the entrance. It is preserved unchanged, including the original frame and cracked glass; the scene displays it at its original aspect ratio. No additional licence information was supplied.

## Ferroviários do Barreiro sports mural reconstruction

`public/images/ferroviarios/sports-mural.png` is an AI-generated reconstruction from the user-supplied entrance-wall photograph, made with the built-in Imagegen tool. It depicts the visible fisherman, butterfly swimmer, footballer, striped tiger motif and runner in the original order; portions occluded by people are inferred. It is not an archival reproduction. The original mural remains the work of its respective artist(s), whose names and licence were not supplied.

The exact generation prompt and source reference are embedded as PNG metadata and preserved in `public/images/ferroviarios/sports-mural.png.json`. The bitmap has a transparent background so the hall's wall colours remain visible through the artwork.

## Sensei character

`public/models/sensei.glb` derives its human mesh, textures and rig from the CC0
Karate prototype above. `tools/build-sensei.py` generates the garment geometry,
woven normal map, emblem, belt and corrective shapes locally. The model uses
the same CC0 license as the prototype. It contains no Kento assets.

The built-in Imagegen tool generated the additional colour reference
`assets/characters/karate/sensei-complexion.png` from an orthographic render
of this fictional character. Blender embeds the image in the hair material.
The Three.js viewer reuses it on the head and blends it with the original
skin and hair maps. The generation prompt is preserved below.

> Create a photorealistic facial texture reference for this fictional adult male karate teacher. Edit the attached image into an exceptionally lifelike skin and hair scan, real adult aged 32, keeping the exact facial layout, head position and portrait framing of the source for 3D texture projection. Orthographic, frontal, no perspective or tilt. Keep the eye centers, eyebrows, nose tip, lips, hairline, and jaw in exactly the same positions and size. Same warm medium tan brown skin, natural dark brown eyes, calm focused expression, mouth closed, natural dark eyebrows, athletic mature face with very short dark beard shadow, realistic skin pore detail, subtle freckles and skin tone variation, skin folds around eyelids, no makeup, dark short tousled hair swept across in the same silhouette, natural hairline. Neutral diffuse cross-polarized illumination evenly on all sides for albedo capture, shadowless, no shine or strong highlights, no dramatic lighting. Same gray background and white gi neckline. No text. Single centered portrait.

## Scenery materials

The app bundles the following [CC0 assets from Poly Haven](https://polyhaven.com/license) in `public/images/materials/`. The app uses locally compressed WebP versions of the 1K diffuse and OpenGL normal maps. The wood floor uses the diffuse map for both colour and grain relief. The four sky maps use the upper hemisphere of each 2K HDR panorama, tone mapped for this renderer. The original lighting and animation in the app remain independent of the source files.

| Asset                                                                                                   | Artists                                 |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| [Wood Floor](https://polyhaven.com/a/wood_floor)                                                        | Dimitrios Savva                         |
| [Coast Sand 01](https://polyhaven.com/a/coast_sand_01)                                                  | Rob Tuytel                              |
| [Seaside Rock](https://polyhaven.com/a/seaside_rock)                                                    | Dimitrios Savva                         |
| [Old Stone Wall 02](https://polyhaven.com/a/old_stone_wall_02)                                          | Charlotte Baglioni                      |
| [Defense Wall 02](https://polyhaven.com/a/defense_wall_02)                                              | Rob Tuytel                              |
| [Forest Ground 05](https://polyhaven.com/a/forest_ground_05)                                            | Charlotte Baglioni                      |
| [Japanese Cedar Bark](https://polyhaven.com/a/japanese_cedar_bark)                                      | Charlotte Baglioni                      |
| [Mossy Rock](https://polyhaven.com/a/mossy_rock)                                                        | Rob Tuytel                              |
| [Snow 02](https://polyhaven.com/a/snow_02)                                                              | Rob Tuytel                              |
| [Dark Rock 02](https://polyhaven.com/a/dark_rock_02)                                                    | Amal Kumar                              |
| [Belfast Sunset (Pure Sky)](https://polyhaven.com/a/belfast_sunset_puresky)                             | Greg Zaal, Dimitrios Savva, Jarod Guest |
| [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | Greg Zaal, Jarod Guest                  |
| [Snow Field (Pure Sky)](https://polyhaven.com/a/snow_field_puresky)                                     | Jarod Guest, Sergej Majboroda           |
| [Wasteland Clouds (Pure Sky)](https://polyhaven.com/a/wasteland_clouds_puresky)                         | Jarod Guest, Sergej Majboroda           |

The cedar, snow cedar and broadleaf cutouts are original procedural foliage textures.

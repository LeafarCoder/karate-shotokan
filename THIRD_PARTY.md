# Third-party assets

## Dojo portrait

`public/images/dojo/founder.png` is the photograph supplied by the user for the dojo founder display, preserved without alteration. No additional license information was supplied with the image.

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

`public/audio/ja/*.mp3` contains synthesized Japanese pronunciation generated with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), voice `jf_alpha`. The model and voice weights are Apache-2.0 licensed. The model weights and inference dependencies are authoring tools and are not shipped with the website. `tools/generate-pronunciation.py` documents regeneration.

`kiai.mp3` is a generated Japanese “えいっ!” vocal effect, normalized for the kata impact cue. It is not a recording of a martial arts instructor.

# Editable karate character — prototype 3

This is a derivative of the project's CC0 MPFB anatomy and CC0 garment topology.
It does not contain geometry from the CGTrader listing or the static Sketchfab
female model. Anatomy and facial sculpt remain MPFB. This is not a new human
mesh or a newly designed anatomical rig.

Prototype 1 used oversized independent tubes for sleeves, torso and trouser legs.
Prototype 2 replaces them with sewn topology: one connected jacket surface
including shoulders, sleeves and armpits, and one connected trouser surface
including both legs and crotch. Source seam vertices are welded, sleeves are
extended with connected edge rings, and the neckline/diagonal overlap is shaped
on the jacket itself. The garment still needs artistic refinement.

Prototype 3 cuts the front from neckline to hem and crosses the two fabric flaps,
with the anatomical left flap outside. A 36 mm folded facing follows the back
neckline and diagonal front edge down to the belt. The former stair-stepped gray
material band is removed. New sleeve rings taper continuously from the source
upper sleeve; the previous enlarged elbow/forearm bulge is removed.

## Files and reproduction

- `karate-prototype.blend`: neutral editable character, connected jacket and
  trousers, separate belt, armature, packed source textures and studio lighting.
  The disabled `Referência · corpo completo (oculto)` collection preserves the
  full anatomy. Rendered/web anatomy omits skin covered by the outfit.
- `karate-pose-review.blend`: review copy with named pose actions generated from
  the application's actual skeleton transforms.
- `preview.png` and named pose PNGs: initial visual review, not approved finals.
- `../../../public/models/karate-prototype.glb`: browser export.
- The adjacent JSON records bind data and coordinate conventions.

From the repository root:

```sh
# Requires artifacts/mpfb-human.blend from tools/build-mpfb.py --source.
/Applications/Blender.app/Contents/MacOS/Blender --background --python tools/build-karate-model.py
node tools/check-karate-model.mjs --review
/Applications/Blender.app/Contents/MacOS/Blender --background --python tools/render-karate-model.py
```

The review JSON is temporary at `/private/tmp/karate-model-poses.json`. Rebuild
the review after changing either the mesh or the motion solver. The neutral
source remains separate from the review actions; web export has no baked clips.

## Decisions carried forward from earlier model work

- Preserve the established MPFB bind skeleton and anatomy in this first iteration.
  The shared motion solver still assumes its existing segment dimensions; a
  future body-proportion profile must change IK and target scaling together.
- Keep pelvis and hip sockets distinct; never infer a knee hinge plane solely
  from a nearly straight or bowed rest leg.
- Retain 53 MPFB base bones and their existing anatomical articulations. Add
  12 authored forearm twist deformers, giving 65 exported bones. These distribute
  the existing axial forearm rotation; they are not 12 new anatomical joints.
  The web renderer reuses these bones and weights rather than creating duplicate
  helpers. Blender exposes `forearm_roll_l/r` custom properties in radians.
- Reuse constrained kihon/kata motion, hand poses and toe articulation.
- Keep shoulders/armpits and crotch physically connected. The build asserts one
  cloth component per garment, three open-jacket boundaries (front/neck/hem form
  one loop, plus two cuffs) and three trouser openings
  before thickness. The GLB check also welds UV seams and follows triangle edges
  to verify actual connected geometry, independently of object count.
- Use restored complete anatomy to shape the neckline. The render/web model
  then removes covered torso, upper-arm and leg skin, retaining overlap beneath
  cuffs and hems. The complete reference is excluded from web export.
- Export four normalized weights per vertex and use linear skinning in Blender
  too. Preserve Volume is deliberately off so it cannot hide browser pinching.
- Remove the eye atlas's opaque blue corneal shell in the source itself.
- Inspect the exported model as well as Blender renders. Automated checks cover
  normalization, finite bounded skinning, all techniques and five Heian kata.

## Known unfinished work

This is a connected garment blockout, not a finished karate uniform. Collar,
overlap, fold shapes, armpit/crotch deformation and waist fit still need artistic
refinement. There is no fabric texture, cloth simulation, cloth collision system,
corrective morph system or new facial sculpt. Removing covered skin prevents
that skin protruding; it does not prevent cloth self-intersection.

Additional milestones: calibrated body profiles, shoulder-girdle motion,
independent neck/wrist controls, corrective shapes driven in the browser, then
male/female variants and mobile texture/geometry optimization. Corrective shape
export is currently off; adding shape keys alone would not drive them in the app.

Acceptance requires visual review of high kicks, low stances, hikite, pronation,
open/fist transitions and turns from several angles, including movement between
poses. Passing numerical checks does not prove correct karate or good cloth fit.

## Research-informed authoring workflow

Use the language model to interpret references, parameterize anatomy/patterns,
operate Blender and review results. Keep shape/pose constraints explicit and
compare front, side, back and close-up views after each substantial edit.
Computer-use clicks, Python and MCP are control mechanisms; none guarantees good
topology, tailoring or skinning without visual feedback.

- [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) supports live
  Python plus multi-angle, wireframe, X-ray and animation-strip inspection.
  It is a community bridge, not an automatic character artist. It is not required
  by our scripts and has not been installed as part of this prototype.
- [ChatGarment](https://chatgarment.github.io/) and
  [AIpparel](https://georgenakayama.github.io/AIpparel/) generate/edit sewing
  patterns from text/images with specialized multimodal models. Their relevance
  is pattern-first construction, followed by draping/simulation; they have not
  been run or validated on this karate uniform.
- [GarmentCode](https://github.com/maria-korosteleva/GarmentCode) exposes
  parametric sewing-pattern programs, a better long-term representation for
  cut, ease, sleeve dimensions and lapel overlap than ad-hoc vertex displacement.
- [Blender sewing springs](https://docs.blender.org/manual/en/5.0/physics/cloth/settings/shape.html)
  provide a native way to assemble cloth panels. The specialized alternative is
  [Marvelous Designer](https://www.marvelousdesigner.com/explore/marvelous-designer-garment-simulation-sculpting-workflow),
  which builds garments from 2D patterns, sewing and cloth simulation before
  downstream topology, texturing and animation work.
- [UniRig](https://github.com/VAST-AI-Research/UniRig) and its successor
  [SkinTokens](https://github.com/VAST-AI-Research/SkinTokens) automate skeleton
  and skin-weight prediction. They are candidates for an unrigged body, not a
  replacement for karate-specific deformation and joint-direction validation.

Recommended next stage: define real front/back/sleeve/gusset/collar patterns,
assemble and drape around the full source body, retopologize the result, bake
fabric detail to textures, then bind and author pose correctives. Evaluate all
of this in the exported GLB. The current prototype still uses explicitly edited
mesh topology and has no pattern-based simulation; do not describe it as such.

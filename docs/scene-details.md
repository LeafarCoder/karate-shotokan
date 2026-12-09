# Restrained scene detail

The forest's solid canopy spheres and cones have been replaced with visible trunks, branching crowns, small folded leaves and pine boughs. Heights and canopy levels vary, so the view reads as woodland around a glade rather than a row of tall bushes. The fuller forest now has 99 trees with overlapping near and distant crowns. Ground cover follows tree roots and stream banks, mixing ferns, grasses, broad-leaf rosettes, low shrubs, moss and scattered leaf litter. Three near-clearing crowns are Ōshima cherries with green leaves and individually modelled white blossoms.

The woodland uses ten instanced batches, shared geometry and one shader time uniform for the leaf breeze. No per-leaf object or per-frame matrix update is needed. The current fixture has fewer than 210,000 instances and 650,000 vegetation triangles. Triangle detail increases; the saved practice view uses fewer draw calls than the original forest. The review counters are not a claim about a particular phone's frame rate.

Low vegetation is placed beyond a 5.8 m radius around the clearing centre, with exclusion zones for the stream and path. Tree trunks start farther out. Regression checks use actual Three.js matrices and geometry to check the full kata clearance, below-knee ground cover, multiple canopy heights, finite transforms and bounded geometry counts.

Other scenes get a small number of peripheral details: a side bench and folded towel in the dojo, shoreline shells and wrack on the beach, muted mineral deposits near volcanic outcrops, and approach footprints and shrine-eave icicles in the snow. The training surface remains clear. The forest ground extends farther to support the longer river.

The [latest forest/river comparison](../references/forest-review/index.html) shows the fuller canopy and both directions along the river. Water and irregular banks now span 200 m, beyond the 70 m fog horizon even at the maximum orbit distance. Ripple spacing is preserved as the river grows, and the repeated bank stones use one instanced draw batch. Regression checks cover both endpoints, ground clearance, bank continuity, low-plant variety and canopy coverage around the clearing.

The saved [scene comparison](../references/scene-review/index.html) uses the same fixed cameras and human model before and after. Rebuild the captures with `node tools/references/render-poses.mjs --scenes`, then run `node tools/references/build-scene-review.mjs`. Baseline captures accept the renderer's `--baseline /snapshot/root --stage before` options.

## Lighthouse beacon

The beach lighthouse has a warm lens and a softly fading, fog-aware beam. It makes one full revolution every 30 seconds, including while the technique playback is paused. The existing reduced-motion preference keeps the beacon static. One local spotlight is limited to 24 m and casts no shadows, keeping its light away from the training area. The preview renderer also reports shader errors so a lit lens alone cannot hide a missing beam.

[Two phase views](../references/lighthouse-review/index.html) show the same camera at 0 and 7.5 seconds. Rebuild them with `node tools/references/render-poses.mjs --scenes --only praia --output references/lighthouse-review`.

## White-flowering Japanese trees

Three Ōshima cherries (_Prunus speciosa_) frame the clearing at (-10, -10), (11, -10) and (-11, 8). Five cupped white petals and warm centres are distributed through their green branching crowns, using one additional instanced batch and the existing gentle breeze. The training surface, stream and path stay clear; the fixture remains below 650,000 vegetation triangles.

Botanical references: [Kew — native to Japan’s Izu Islands](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:730291-1), [Keele University — white flowers opening with fresh leaves](https://www.keele.ac.uk/arboretum/nationalcollectionoffloweringcherries/collection/speciosa/). The blossoms are stylised for scene readability.

[Fixed-camera comparison](../references/flowering-forest-review/index.html).

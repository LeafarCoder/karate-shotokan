# Restrained scene detail

The forest's solid canopy spheres and cones have been replaced with visible trunks, branching crowns, small folded leaves and pine boughs. Heights and canopy levels vary, so the view reads as woodland around a glade rather than a row of tall bushes. Ground cover consists of discontinuous low fern/grass pockets and scattered leaf litter. The former large pink canopy clusters are replaced by one lighter flowering tree.

The woodland uses six instanced batches, shared geometry and one shader time uniform for the leaf breeze. No per-leaf object or per-frame matrix update is needed. The current fixture has about 66,000 instances and 245,000 vegetation triangles. Triangle detail increases; the saved practice view uses fewer draw calls than the original forest. The review counters are not a claim about a particular phone's frame rate.

Low vegetation is placed beyond a 6.7 m radius around the clearing centre, with exclusion zones for the stream and path. Tree trunks start farther out. Regression checks use actual Three.js matrices and geometry to check the full kata clearance, below-knee ground cover, multiple canopy heights, finite transforms and bounded geometry counts.

Other scenes get a small number of peripheral details: a side bench and folded towel in the dojo, shoreline shells and wrack on the beach, muted mineral deposits near volcanic outcrops, and approach footprints and shrine-eave icicles in the snow. The training surface and its existing terrain remain unchanged.

The saved [scene comparison](../references/scene-review/index.html) uses the same fixed cameras and human model before and after. Rebuild the captures with `node tools/references/render-poses.mjs --scenes`, then run `node tools/references/build-scene-review.mjs`. Baseline captures accept the renderer's `--baseline /snapshot/root --stage before` options.

# Restrained scene detail

## Volcanic summit

The bubbling pool and all five lava streams share a single animated material sampled in world metres. Pool and outlet geometry overlap at the same lava level, keeping the pattern scale, motion and colour continuous. Flat, irregular ribbons replace the former hexagonal lava tubes; distant molten surfaces fade into the ash haze.

Three connected caldera ridges surround the summit at different depths, replacing the isolated cones. Charcoal and weathered mineral colours, fine basalt grain, cooled-flow fractures, a broken crater lip and instanced clinker create a barren volcanic setting. The existing bubbling domes, splashes and smoke remain. The full kata shoulder stays level and clear, and reduced motion still freezes the environment.

`node tools/check-extra-scenes.mjs` verifies lava joins, shared material identity, all five kata clearances, surrounding ridge coverage and finite animated geometry. Render the seven fixed views with `node tools/references/render-poses.mjs --scenes --only vulcao --output artifacts/volcanic-review`; these include two animation phases at the outlet, reverse and low orbits, and a 390 × 844 portrait view. The practice fixture uses 52 draw calls versus 58 before this change, with approximately 178,000 rendered triangles versus 97,000; these counters are not a phone frame-rate measurement.

## Other scene detail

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

## Dojo Barreiro

Choose **Cenário → Dojo Barreiro** for the Grupo Desportivo dos Ferroviários do Barreiro hall. The [12 December photo audit](ferroviarios-photo-audit-2026-12-12.md) supplied the December 13 refinement. Room dimensions remain estimates (approximately 12.8 × 30 m, eaves 6.1 m, ridge 7.95 m); the reference photos do not establish an exact survey.

The window wall has nine full arched red-steel windows plus a separate arched transom over the metal exit. Seven opaque grey blinds toward the stage have fixed, varied drops, bottom bars and cord loops; the two nearer the exit are uncovered. The nearest window has three dark/open-looking cells, matching the reference without invented glass shards or hinge angles. Other cells use grey dusty/wrinkled backing rather than uniformly glowing blue glass. White vertical panelling covers the lower window wall with a cap, joints and occasional traces of the old red stripe. There are no exposed black vertical columns on this wall. The framed Funakoshi portrait and name sit between the fourth and fifth full windows counted from the exit, preserving their biography interaction.

The dark ribbed metal double exit has red panic bars, one outward-open leaf, a warm-coloured lobby with notices, a checker-plate threshold, emergency pictogram, indicator light and conduit. Its transom retains red mullions. The opposite wooden double door uses fine veneer, hinges, round handle roses/keyhole escutcheons, taped notices and local jamb repairs. Its original 95° inward-open leaf remains clear of the whiteboard assembly and waiting seats; the earlier wooden-door exit sign is retained from the historical reference.

Ten closely spaced grey upholstered seats have a continuous curved seat/back profile, pale shells, blue zigzag bands, a shared dark underframe and a low grey base strip. Eight seats remain empty; a backpack with pale hanging straps and a small bag occupy two seats. Trainers, sandals, sparse bags and a jacket stay on the blue perimeter, leaving doorways and training space clear. The exact support anchorage and final unobscured real-world chair count remain uncertain.

The entrance ladder-wall corner now has a smaller aluminium-framed, smudged whiteboard, pen tray, markers, green/yellow magnets and a hanging loop. The framed karate chart is separate, just to its right. A round 36 cm clock sits above; honey-coloured ribbed backing spans the assembly. Six individual 43 cm-deep shelf pads with veneer tops, metal rims, gaps and separate dark wall brackets form a roughly 2.56 m run. Cloths, a burgundy bottle and papers occupy only part of it; cones and a white storage rail/hook fixture sit beside it. These are photo-based fitting dimensions.

Only the mural/wooden-door wall has a pale sand-yellow lower half. The other walls remain white, with a red stripe on the ladder and stage walls and only residual red above the newer window panelling. Rigid vertical profiled cladding and fasteners replace the former high entrance curtain. A cream utility panel, extinguisher, second club shield and historical lettering stand near the metal-exit corner. The earlier transparent sports mural is retained at the user’s request: fisherman, butterfly swimmer, footballer, tiger motif and runner. Occluded portions remain an AI reconstruction; its original prompt and source reference are saved in `public/images/ferroviarios/sports-mural.png.json`. The authentic crest source remains in `THIRD_PARTY.md`.

The beige plastic/foam training floor has narrow angled interlocking joints, directional scuffs and low bump relief. Its actual beige/blue boundary follows the tooth shape, with a roughly one-metre blue border and a level top for foot contact. Both colours use metre-scaled textures. White plaster has fine pores and non-repeating world-space paint variation; panelling, veneer, metal and cloth keep distinct surface detail. The pale pitched ceiling retains black trusses, fine ties and panel joints, with compact white light fittings. Loose ropes and wall anchors appear at the stage/window end, with a low storage bench and green ball underneath.

The raised stage retains its one-metre platform, blue folded curtain, red proscenium, unobscured club crest and flat red gable painting. Wall bars stop three structural bays short of the stage and leave the entrance fixture corner clear. Their uprights meet the floor; the two upper rungs project out with wider spacing. Three flexible kicking planks retain 2 cm pads mounted only on the front near their tops. Gym boxes, upright crash mats, a vaulting horse and coloured mat stacks remain near the stage, outside the protected kata area.

Run `node tools/check-ferroviarios.mjs` for geometry, floor/kata clearance, door swings, shelf count, window/transom layout and roof cutaway. The hall is approximately 69,000 triangles, below its 100,000 triangle budget. `node tools/check-dojo-philosophy.mjs` covers portrait picking behaviour. Render the overview and details with `node tools/references/render-poses.mjs --scenes --only ferroviarios --views entrance-wall,whiteboard,seat-detail,wooden-door,windows,window-detail,side-exit,floor-corner,ceiling --output artifacts/ferroviarios-photo-update`.

## Upward camera tilt

Drag vertically from −30° (looking upward) to 85°. At the floor, the camera and look target rise together to preserve the angle with at least 12 cm ground clearance. In Barreiro, the orbit shortens along its viewing ray before reaching the ladders, windows, stage or open wooden entrance. Panning keeps its focus inside the room. Standard presets restore performer framing; the roof cuts away above 6 m while indoor lights stay active. `node tools/check-camera.mjs` verifies wall/floor limits, extreme pan and preserved viewing angles. Use `--views zoom-ladders,zoom-windows,ceiling` for focused verification.

## Dōjō Kun and Funakoshi

The dojo's rear wall carries the five complete Japanese Dōjō Kun phrases as vertical scrolls, ordered from right to left. Each begins with 一 (hitotsu, “one”), giving the maxims equal standing. A separate, shorter 空手道 scroll sits beside the founder portrait. Texture and paper aspect ratios match, and lettering is centred and fitted to the available height.

Select a scroll to read its meaning in Portuguese in the explanation panel. Select the Gichin Funakoshi photograph or caption in either indoor scene to read his biography and influence on Shotokan. The right panel shows this content only after selecting the portrait or a scroll; it has no permanent library or philosophy links at the top. **Voltar ao treino** or Escape restores the current technique or kata; choosing another technique, kata movement or environment also returns to training. Camera drags, modified pans, pinches and cancelled contacts do not select wall objects.

Sources: [JKA philosophy and five principles](https://www.jka.or.jp/en/about-jka/philosophy/), [JKF Japanese text](https://www.jkf.ne.jp/karate-word/kw-karatedogojokun), [JKA biography](https://www.jka.or.jp/en/about-jka/supreme-master-funakoshi-gichin/), and [ASKF vertical calligraphy display](https://askf.org/dojo/). “No first attack” is explained as one of Funakoshi's twenty precepts, separately from the five Dōjō Kun maxims.

Run `node tools/check-dojo-philosophy.mjs` for text fit, paper proportions, reading order, ray picking, occlusion and gesture checks.

## Dojo equipment, materials and deeper garden

The former pair of bare uprights is now a wooden equipment rack with cross braces, feet, hooks, two stitched focus mitts and a kick shield. The separate makiwara has a tapered wooden board, a fixed metal mounting foot, bolts, a padded striking area and 32 individual rope coils. Entrance shelves hold sandals; spare rolled mats and a cloth bag sit beside the side bench.

Deterministic local canvas textures add timber grain, fine shoji-paper fibres, polished floorboard joints and wear, cloth weave, rope fibres, stone grain and plaster pores. Floor, stone, timber, fabric and rope use bump detail. The floor uses one atlas across the full 18 m room, with individually staggered boards and matching colour/relief joints, so repeated texture tiles cannot create square patches or interrupt the grain. These are generated materials, with no external image downloads or per-frame texture regeneration.

The garden extends 23 m from the rear doorway and widens beyond the foreground courtyard. Its path passes a water basin and stone lantern, crosses an irregular recessed pond on a low cedar bridge, then continues to a distant slatted screen. Eight branching trees, bamboo, moss and ferns create foreground, middle and background layers; 11,320 individual leaves and the undergrowth use seven instanced batches. A pale sky and planting beyond the rear wall replace the previous dark backdrop. The pond has a real opening through the gravel, a lower stone bed, subtle moving ripples and three small koi. Existing reduced-motion behaviour freezes the garden animation.

The central training area stays clear. `node tools/check-dojo-details.mjs` verifies material maps, finite and bounded geometry, the full kata clearance, path length, pond opening and depth, bridge clearance, and fish containment. The fixed-camera renderer now includes `equipment`, `garden-entry`, `garden`, `garden-depth` and `floor` views for the dojo. Render them with `node tools/references/render-poses.mjs --scenes --only dojo --output artifacts/dojo-detail-review`.

## Background practice groups

The black-belt woman and her mat now occupy the diagonally opposite corner at (5.9, 6.4), facing inward. Her existing practice and stretching routine is unchanged. Four students in two staggered rows near the left rear corner repeat oi-zuki and age-uke, with individual phase offsets, tempos, rests and a small pace variation. A second group on the right contains two facing pairs: jōdan oi-zuki with age-uke, and chūdan oi-zuki with soto-uke. Each pair shares preparation, attack/block, recovery and rest beats; the two pairs have different clocks. Orange, green, blue and brown belts distinguish the partners.

The eight additional students use the existing figure renderer with lower background geometry detail (29,536 triangles in total). Their simple standing drills keep the soles level through the steps. Animation pauses in hidden tabs and for wholly offscreen groups; reduced motion uses static guards. `node tools/check-dojo-group.mjs` verifies one minute of matching paired timing, individual offsets, non-contact attack/guard distance, fixed limb lengths, full wall/floor/kata clearance, the geometry budget and pause behaviour. Fixed-camera previews include `students`, `students-later`, `partners`, `partners-later` and `mat-corner`.

The continuous floor atlas retains strong longitudinal grain, small pores, occasional elongated knots, visible staggered joints and board-tone variation. Colour and relief use the same per-board layout, without square repetition boundaries.

## Startup sound and background practice

Audio is attempted automatically, without an activation button. If the browser rejects first-visit autoplay, the next trusted click or keypress anywhere on the page unlocks sound without focusing the canvas. The app does not force pointer or keyboard focus. Browsers can still require this initial interaction.

On a first visit, kata playback and its audio wait at the start while the guide is open. Skipping, closing or completing the guide starts the kata. Reopening the guide pauses practice and restores its previous playing or paused state when the guide closes. Returning visitors who have already seen the guide keep automatic startup.

Kata time advances independently of rendering. A hidden tab updates playback from elapsed time without drawing the 3D scene, while the full remaining voice/count/kiai soundtrack is scheduled on the Web Audio clock. Returning to the tab displays the current movement. Pause cancels queued audio immediately; mute, volume, speed, voice and movement changes update the audio schedule. Ambient sound is no longer stopped by a tab visibility change, and follows the playback pause state. Manual pronunciation remains available while paused.

`node tools/check-background-audio.mjs` verifies hidden-tab time, rendering suspension, complete audio scheduling, speed/voice changes, cancellation and autoplay gating. Browser checks cover blocked and permitted autoplay, another tab taking focus, continued audio/count progress, and pause/mute.

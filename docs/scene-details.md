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

Choose **Cenário → Dojo Barreiro** for the photo-based reconstruction of the Grupo Desportivo dos Ferroviários do Barreiro hall. Looking toward the stage, the arched windows and partly lowered grey blinds are on the right, and the long wooden wall bars are on the left, ending three structural bays before the stage. Their uprights meet the floor; the two upper rungs project out from the regular rung plane and have wider vertical spacing. The resulting storage corner holds upright crash mats, stacked coloured mats, wooden gym boxes and a small vaulting horse. Three wooden kicking planks with 2 cm black pads mounted flush on their front faces near the top stand in the penultimate wall bay; two additional multicoloured mat stacks extend along the stage edge toward the windows, leaving the access steps clear. The raised stage has a one-metre platform, a red proscenium and a folded blue curtain. The opposite end has brown entrance doors with the wall-side leaf open into a short passage, an information board in the clear ladder-wall corner with the smaller karate chart inside its right side and a thin 1.5 m wooden shelf with metal edging below, a photo-guided sports mural reconstruction and a high pale curtain. The pitched ceiling follows the newer close-up: pale panels, black steel rafters continuing into visible black columns on the ladder wall only, and thin tie rods, with suspended lamps and fluorescent battens. Grey roller blinds have varied, repeatable drops, including two almost fully raised blinds that reveal the arched red window frames.

The cream training floor has subtle, slightly darker stepped zigzag joints between one-metre interlocking plastic squares. Both floor colours use a four-metre texture atlas with small tile-tone variations, rubbed marks and faint sole scuffs, plus fine bump and roughness detail. World-scaled UVs preserve the one-metre joint spacing and align the blue and cream patterns while keeping the surface level. It has a roughly one-metre blue perimeter, measured from the side walls, entrance wall and stage front, and stays clear of event tables and loose chairs. Ten dark moulded waiting seats line the entrance wall beneath the mural for parents. Two seats hold gym bags; a sparse, fixed irregular scattering of other bags and sandals sits under seats, between the row and wooden door, and beneath the floating shelf. The doorway and training area remain clear. The row, mural and its historical caption sit 0.6 m farther toward the wooden door, with a clear gap at the doorway. Their backs have small diamond ventilation slots; steel wall rails and cantilever brackets support them without legs touching the floor, leaving the doorway and door swing clear. Dimensions (approximately 12.8 × 30 m, 6.1 m to the eaves) are estimates from the user-supplied photographs; the gym apparatus and mural are interpretations of the photographs. The entrance mural preserves the visible order: fisherman and curved rod, large butterfly swimmer above the other figures, footballer, striped tiger motif and runner. Foreground spectators hide parts of the original, so those portions are inferred. Its transparent raster texture was generated with the built-in Imagegen tool; its prompt and source reference are stored alongside the asset. The actual club crest is downloaded from the club’s official website and centred above the stage (source in `THIRD_PARTY.md`). Repeated wall bars and roof members use instanced meshes. The roof cuts away for elevated camera views, while the hall lights stay active.

Run `node tools/check-ferroviarios.mjs` for geometry, floor clearance, stage height and roof-cutaway checks. Rebuild twenty fixed-camera previews with `node tools/references/render-poses.mjs --scenes --only ferroviarios --output artifacts/ferroviarios-review`.

## Upward camera tilt

Drag vertically to orbit from −30° (looking upward) to 85°. When a low orbit or pan reaches the floor, the camera and its look target rise together so the viewing angle is preserved and the camera remains at least 12 cm above ground. Standard camera presets restore the usual performer framing. In the Barreiro hall, an orbit also shortens along its viewing ray before reaching the ladders, windows, stage or open entrance door. Panning keeps the focus inside the room; upward ceiling views and the high roof cutaway remain available. `node tools/check-camera.mjs` verifies floor clearance, wall limits and preserved viewing direction across zoom distances, orbit angles and extreme panning. Use `--views zoom-ladders,zoom-windows` for maximum-zoom side-view renders.

The entrance-end ladders stop one additional section short of the board. The board and shelf sit farther from the wooden doorway, and the karate chart is contained within the board. The doorway is an actual opening through the wall; its solid brown leaves carry notices, and the wall-side leaf rests open at 95°. Geometry checks sample the full opening swing to confirm it clears the support. Use `--views entrance,entrance-corner,mural` for a focused entrance render.

The window-wall bay closest to the wooden entrance contains a second exit: two solid grey metal leaves with inset panels, handles, a metal frame and a green exit sign. It replaces that bay's glazing, blind and sill, with a genuine floor-level opening through the white plaster wall and red stripe. The other eight windows remain.

The window wall has plain white piers without exposed black vertical beams. A small framed Gichin Funakoshi photograph hangs between the third and fourth windows counted from the entrance door, with his name beneath it. The portrait and caption are enlarged by 20% from the initial Barreiro version. It reuses the unmodified portrait from the other dojo at a smaller display width, preserving the original image aspect ratio.

The club crest is painted on the front gable above the stage frame, with its bottom point clearly above the red lintel even from low viewpoints. Thin red painted lines trace the gable's lower edge and sloping shoulders, with a larger shield outline around the crest, following the original photo. The lines are flat decals rather than projecting bars. `stage-crest` and `stage-crest-low` captures check frontal and low-angle visibility; ray checks cover the crest's full vertical extent against the red stage frame.

Only the wooden-door entrance wall has a warm yellow lower half with off-white plaster above and no red stripe. The ladder, window and stage walls are white, with a thin red stripe; the window-wall stripe leaves the metal exit clear. Deterministic generated textures add fine plaster pores, subdued floor wear, light dust at ceiling-panel joints and a fine curtain weave. Broad paint variation uses two scales of smooth world-space noise, instead of tiled stain shapes, so distinctive marks do not repeat along the walls. Wall, floor and ceiling UVs are projected in metres so the texture scale stays consistent across differently sized panels. The red stage proscenium and painted gable details remain as in the stage reference. Surface bump and roughness maps are disposed when changing environments.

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

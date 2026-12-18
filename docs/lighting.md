# What the lighting experiment measures

On the tested RTX 5060 Ti, the hybrid game rendered a frame **48.99× faster** than the included WebGL 3D path tracer. When both pipelines used the same rasterized scene and only the local lighting algorithm changed, the frame advantage was **1.20×** at 64 rays per grid cell. The 3D result includes all the savings of rasterization. It cannot be attributed to wave propagation alone.

## GPU measurements

The standalone build ran in headless Microsoft Edge 159.0.4402.55 at 1920 × 1080 on Vesper. The renderer reported NVIDIA GeForce RTX 5060 Ti through ANGLE D3D11. Each row except the cold start uses the median of nine samples from `EXT_disjoint_timer_query_webgl2`. See [the individual readings](measurements.json).

| Scope | Work per measurement | GPU ms |
| --- | --- | ---: |
| Wave propagation | 3 steps at 384 × 384 | 0.01823 |
| Surface wave, steady state | 3 steps and light filter | 0.03077 |
| Surface rays | 1 ray per cell | 0.02467 |
| Surface rays | 8 rays per cell | 0.08127 |
| Surface rays | 64 rays per cell | 0.47731 |
| Game frame in surface comparison | Wave lighting, shadows, planar reflection and main camera | 2.386 |
| Game frame in surface comparison | 64 rays per cell replacing the wave update | 2.859 |
| Cold wave crossing | Reset and 574 steps, one observation | 3.921 |
| Game frame in 3D comparison | Same game renderer, separate timing run | 3.478 |
| Path-traced frame | One new sample per pixel, 3 bounces | 170.371 |

**Surface comparison.** The 64-ray pass took 15.51× as long as the wave update. Both passes include the same energy filter. One ray per cell is faster than the wave update. The ray shader uses stratified angles, analytic intersections with 12 disks and four light sources, and up to two specular reflections. Both algorithms cover the same surface grid. The ray shader uses circular lights and adds radiance. The field uses Gaussian sources and adds signed amplitudes. They differ in noise, diffraction, coherence, light intensity calibration and propagation delay. No visual-error equivalence is claimed.

**3D comparison.** The optional reference expands the visible scene into a 1,431,036-triangle static snapshot and builds a BVH. It shares the camera, geometry, environment, sun and underlying PBR maps. It uses emissive materials for luminous meshes and omits the custom field, planar reflection shader, atmospheric sprites, fog and hemisphere fill. It traces direct and indirect illumination in 3D. The measured iteration includes accumulation and display. The [lab preview](path-traced.jpg) combines 12 samples per pixel including warm-up. BVH and snapshot preparation took about 3.73 seconds and are excluded, as is shader compilation. This uses [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) with shader-based triangle traversal. No dedicated hardware ray-tracing API was used.

**Interpretation.** These are GPU timings for a fixed view. They exclude one-time shadow and environment baking, browser UI, input, most CPU work, relay readbacks and frame pacing. Distant reflection views are cached and refreshed on a schedule, so per-frame cost varies with movement and the number of visible worlds. They are not an FPS guarantee. The 10× target holds for the tested full-scene software path tracer and the 64-ray lighting pass. A universal 10× advantage over hardware ray tracing or equal-quality rendering remains unproven.

## The field

![Signed amplitude across Vesper](wave-lab.jpg)

Each planet provides a natural two-dimensional boundary. The active disk spans 52 m in a 384 × 384 grid, with a spacing of about 13.54 cm. Two complex scalar fields share one RGBA16F texture. RG carries coherent light from four sources. BA carries the player's finite-duration probe. Three rotating textures hold the past, current and next states.

For each component, the five-point finite-difference update is

```text
L(u) = north + south + east + west - 4u
next = (2u - (1 - loss) previous + 0.67² L(u)) / (1 + loss) + drive
```

The Courant number is 0.67. Rock footprints enforce zero amplitude, producing reflected waves with phase inversion. A 3 m absorbing band damps outgoing waves near the rim. The lab controls the nominal wavelength in cells. Numerical dispersion means the measured wavelength can differ slightly. At the default 12 cells it is about 1.63 m. At 180 steps per second, the simulated propagation speed is about 16.3 m/s. Signed inspection slows this to 24 steps per second for readability.

## What appears on screen

The material shader used to display point samples of the coherent field. Even after time averaging, two sources at the same frequency produce stationary bright and dark bands. The game now averages squared magnitudes and phase currents across space. Each 4 × 4 block produces two energy values and a two-component current, estimated from the imaginary part of the conjugate field times its gradient. A separable Gaussian then smooths the resulting 96 × 96 texture. The aperture scales with wavelength. The materials use the filtered illumination and direction for diffuse and specular shading, with an approximate falloff above the surface. The relay and the lab's signed display still read the original complex samples.

This is an approximation for visible illumination. It reduces the contrast of fringes at the scale of the game. It does not simulate broadband visible wavelengths, polarization, or a three-dimensional Maxwell field.

![Cinder reflected at the edge of Vesper](rim.jpg)

Each disk, including distant scenery, has a reflection camera aligned with its plane. The camera clips geometry below the plane. Near reflections update every frame. Distant views cover the whole disk, reuse their projection while the player turns, and refresh in order of camera movement and age. New views populate immediately. Reflections remain available during transfers. This is a single reflection bounce. Reflected surfaces do not recursively render their own mirrors.

The renderer also captures a sky and surrounding-world environment for each playable disk. Glossy objects use those static maps. Sun visibility is rendered from all static world geometry into a depth map for each disk, so another world can block the sun. A dynamic shadow map follows the suit. Rock footprints reduce ambient fill at ground contacts. These image and shadow passes use rasterization. The wave solver supplies local emitter illumination and the signal used for gameplay.

## How the worlds share phase

The game links two problems that usually have separate state. Light transport and gate activation use the same simulation. A relay listens for pulse energy in a 3 × 3 patch. After a successful arrival it samples two strips spaced six cells apart. With complex amplitudes A and B, the transmitted angle is the argument of the sum of conjugate(A) times B across corresponding cells. The common oscillation cancels. On the next disk this single angle shifts one of the two relay sources. All five disks keep their own field. The current disk advances continuously. During flight the departing and arriving fields run together, and the remaining disks reuse their stored lighting. Approaching from a different side can produce different illumination on the next world.

This cross-world phase handoff is the project's experimental design. Finite differences and wave-optical rendering have prior art, including [the scalar FDTD notes](https://uspas.fnal.gov/materials/10MIT/FDTD_Basics.pdf), [TU Braunschweig's wave optics project](https://graphics.tu-braunschweig.de/projects/wave-optics-rendering) and [research on wave-optical light transport](https://research.nvidia.com/labs/rtr/publication/steinberg2026pathintegral/). No claim of research priority is made.

## Verification

Run `node test/game.mjs --offline` with the browser test dependency installed. The following measurements use the actual field render targets, in simulation units.

| Probe | Observed energy |
| --- | ---: |
| 5 m away, after 8 steps | 0 |
| 5 m away, after 80 steps | 0.06435 |
| Origin, no obstacle, after 106 steps | 0.00000947 |
| Origin, reflecting disk 4.5 m away, after 106 steps | 0.01129 |
| Gate center, matched phases | 0.02510 |
| Gate center, opposite phases | 0.00715 |

The reflection test first disables the distant surface's mirror and checks the main view for changed pixels. It then hides Cinder **only during reflection capture**, restores it before the main draw and counts the changes in the image. In the 1080p test the first check affected 17,974 pixels and the second affected 37,851. Six mirrors were visible. In a clear patch, normalized variation between adjacent energy samples fell from 0.862 to 0.037 after filtering. The test verifies that the raw wave field still produces destructive interference.

The browser check also walks all five disks, triggers a jump, verifies an out-of-range pulse cannot activate a gate, crosses each gap, returns home and restarts. The separate Node tests check local gravity, jump height, collision, recovery and every transfer trajectory. Use `node test/game.mjs --offline --benchmark` to repeat both timing runs.

# Reflector

A third-person expedition across five half-planets. A pulse sent on one world changes the lighting on the next.

**[Play online on a phone or computer](https://cnmoro.github.io/wave_reflections/)** · [Wave lighting vs. ray casting](#how-wave-lighting-works) · [GPU timings](#what-the-ray-comparison-measures)

**Double-click [Reflector.html](Reflector.html) to play offline.** The file includes the game, art, and optional path tracer. Use a desktop browser with WebGL 2, floating-point render targets, and hardware acceleration. The Windows development launcher [Play.cmd](Play.cmd) runs the editable source with Node.js 20 or newer.

![Vesper landing site](docs/vesper.jpg)

## Play

On touchscreens, drag the left stick to walk and push to its edge to sprint. Drag the scene with a second finger to aim. Tap **Jump** to leap. Use **Pulse** near the relay and **Hop** when close enough to travel. The pause menu can reset your position. Both orientations work. Mobile devices use a smaller render budget for shadows and reflections and require WebGL 2 with floating-point render targets.

Walk toward the orange marker. Within 7 m, press **Q** to send a pulse. Once the relay turns cyan, move within 3.35 m and press **E** to hop. Approach from a different angle to change the phase offset carried into the next world. Return to Vesper to finish. Falling off a rim recovers you at the current landing site.

| Input | Action |
| --- | --- |
| WASD, Shift | Walk, sprint |
| Click, mouse, scroll | Capture the pointer, look, zoom |
| Escape or arrow keys | Release the pointer or steer the camera with keys |
| Space | Jump under local gravity |
| Q, E | Send a pulse, hop |
| R | Return to the current landing site |
| L | Wave lab, signed amplitude, overhead view, benchmarks |
| M, F, H, P | Sound, fullscreen, HUD, pause and controls |

The route runs through Vesper (0.72 g), Cinder (1.18 g), Halcyon (0.38 g), Orison (0.94 g), and Nacre (0.51 g). Each disk has a tilted local frame. The suit follows a guided transfer arc between surface frames. Other distant hemispheres are scenery. Progress lasts for the current session.

[See Cinder reflected at the rim](docs/rim.jpg) · [View a transfer to Cinder](docs/crossing.jpg) · [Inspect the simulated field](docs/wave-lab.jpg)

## How wave lighting works

Imagine a lamp, a boulder and a patch of ground directly behind it. **Can light from the lamp reach that patch?**

With **basic ray casting**, a ray from the camera finds the first visible surface. To test direct light there, cast a second ray from the surface toward the lamp. If it hits the boulder first, the lamp contributes no direct light at that point. Finding light arriving by other paths takes additional work.

With **Reflector’s wave solver**, the lamp continuously excites a grid laid across the planet. Each cell passes the disturbance to its neighbours. Part of the wave reflects from the boulder and part spreads around its edges. When the two fronts meet behind the boulder, two peaks add together. A peak and an equal trough cancel. The camera can move while that same field keeps evolving.

### One GPU update

Each playable planet has a **384 × 384 grid** covering its 52 m diameter. One cell spans about 13.5 cm. The [wave shader](src/field.js) stores two complex amplitudes per cell in a floating-point texture. Red and green hold the real and imaginary parts of the combined lamp wave. Blue and alpha hold the suit pulse separately. Each pair records both the strength of the wave and where it is in its cycle.

The GPU solves a damped wave equation using finite differences. Each step updates every active cell in parallel. Here is the rule for one component, where `u` is its current value.

```text
laplacian = north + south + east + west - 4 * u
next = (2 * u - (1 - loss) * previous + 0.4489 * laplacian) / (1 + loss) + drive
```

- `previous` and `u` tell the solver how the wave was moving. Three textures rotate through the previous, current and next states.
- The `laplacian` measures how much the cell differs from its four neighbours. The nominal wave speed is 0.67 cells per step. The update uses its square, `0.4489`.
- `drive` adds the four lamps or the brief suit pulse to their respective channels. Rock cells stay at zero, reflecting waves. Extra `loss` in the outer 3 m absorbs waves near the rim.

At 180 steps per second, a disturbance travels about 16 m per second across the disk. That delay is part of the game. The relay waits for the pulse to arrive before it activates.

### From waves to pixels

The [material shader](src/light.js) needs brightness and a light direction. The solver first squares each complex amplitude’s magnitude (`R² + G²` for lamps and `B² + A²` for the pulse). It averages those energies over 4 × 4 blocks, estimates direction from phase differences between adjacent cells, then smooths the resulting 96 × 96 map with a Gaussian filter. The materials sample that map for diffuse light and glossy highlights.

**Why square first?** Two adjacent samples of +1 and −1 average to zero, even though each carries energy. Squaring first gives an average of 1. Waves can still cancel *at the same cell* before this step. The filter softens visible bands without changing the simulation. The [relay](src/main.js) reads the unfiltered pulse at two receivers and uses their phase difference to shift the timing of one lamp on the next planet.

**Where does the reflection come from?** The waves model local lighting on a flat surface at game scale. Three.js rasterizes the 3D scene, shadow maps handle sunlight, and [mirrored cameras](src/reflections.js) draw the other half-planets in wet ground. Nearby reflections refresh every frame. Distant disks reuse earlier views between updates. To see this in action, walk past Vesper’s first gate toward the rim and look slightly right for [Cinder’s orange edge reflected in the wet rock](docs/rim.jpg).

## Wave lab

Open **Wave lab** or press **L**. Enable **View the surface from above** and **Show signed amplitude in slow motion**, then select **Emit pulse**. Watch the green pulse spread around rocks. Amber and blue show opposite signs of the lamp wave. Try changing the wavelength, then turn off signed amplitude to see the filtered lighting. Closing the lab restores normal speed and shading.

### What the ray comparison measures

**Compare 2D rays** tests both methods on the same surface grid. The [reference shader](src/field.js) goes beyond a single visibility test. From each open cell it samples 1, 8 or 64 directions, checks the nearest hit among 12 circular rocks and four lamps, and allows up to two reflections. It averages the light returned by those paths. Both methods run the same final filter.

| GPU work on Vesper | Wave solver | 1 ray per cell | 8 rays per cell | 64 rays per cell |
| --- | ---: | ---: | ---: | ---: |
| Lighting update with filter | 0.03077 ms | 0.02467 ms | 0.08127 ms | 0.47731 ms |
| Full game frame | 2.386 ms | — | — | 2.859 ms |

These are medians of nine GPU timings on an RTX 5060 Ti at 1920 × 1080. One ray per cell gave the fastest lighting update. At 64 rays per cell, the wave update was **15.51× faster** and the full frame was **1.20× faster**.

**Where the time goes.** Each extra ray adds intersection tests. The wave solver reuses its previous state and takes three steps in this benchmark, reading the same four neighbours per cell each time. Both frame timings also include the cost of shadows, reflections and drawing the scene. Starting from zero, a full grid crossing took 574 steps and 3.921 ms in a separate measurement. The two methods differ in propagation delay, interference and image quality.

**Compare full 3D path tracing** runs a separate [path tracer](src/reference.js) on a static copy of the scene. It times one new sample per pixel and accumulates 12 samples per pixel for the preview. Expect a short pause while geometry and shaders are prepared.

See [the experiment and limitations](docs/lighting.md) and [the raw measurements](docs/measurements.json).

## Work on the project

All runtime dependencies are local. No package installation is required to run or build.

```sh
node server.mjs --open
node --test test/physics.test.mjs
node build.mjs
```

The development server binds to loopback. Edit the files below and run `node build.mjs` to regenerate the standalone HTML.

| File | Responsibility |
| --- | --- |
| [src/main.js](src/main.js) | Controls, orbit camera, player state, relays, transitions and HUD |
| [src/physics.js](src/physics.js) | World transforms, gravity, movement, collision and transfer curves |
| [src/field.js](src/field.js) | Wave solver, relay phase detection, 2D ray tracer and GPU timers |
| [src/light.js](src/light.js) | Wave lighting, sky, sunlight and surface shading |
| [src/reflections.js](src/reflections.js) | Per-disk reflection cameras, environment captures and sun visibility |
| [src/reference.js](src/reference.js) | Optional three-dimensional path-traced reference |
| [src/world.js](src/world.js), [src/suit.js](src/suit.js) | Procedural landscape, relay geometry, suit model and animation |
| [src/audio.js](src/audio.js) | Synthesized ambience and interaction sounds |

### Browser checks

The automated checks need Microsoft Edge and `playwright-core` 1.56.1. Use `npm install` when the development dependencies are absent. To target another installed Chromium channel, set the `BROWSER` environment variable. The offline commands work without the local server.

```sh
node test/game.mjs --offline
node test/game.mjs --offline --benchmark
```

The first check verifies cross-world reflections, spatial filtering, pulse travel, wave reflection, interference, jumping, the lab, all five transfers and restart. The second saves raw timings to `captures/measurements.json`. Omit `--offline` to test the editable source while the server is running on port 4173. Test-only instrumentation is enabled by the `?test` URL query.

With the game server running, `node test/touch.mjs` tests simultaneous movement and camera input, jumping, reset, rotation, the lab and a transfer in a simulated phone browser. To check a deployment, supply a URL ending in a slash as the first argument.

## Art and software credits

- Terrain uses [Rocks Ground 06](https://polyhaven.com/a/rocks_ground_06) by Rob Tuytel, Poly Haven, CC0. The 2K albedo, OpenGL normal, roughness and displacement maps are in `assets/`.
- [Space Grotesk](https://github.com/floriankarsten/space-grotesk) from Fontsource 5.2.5 uses the [SIL Open Font License](assets/LICENSE).
- [Three.js](https://threejs.org/) r180, RoundedBoxGeometry and BufferGeometryUtils use the [MIT license](vendor/LICENSE).
- The optional reference bundles [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) 0.0.24 and [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) 0.9.2. See the [path tracer license](vendor/LICENSE-pathtracer) and [BVH license](vendor/LICENSE-bvh). The bundle includes Three.js Pass utilities and imports the shared Three.js core.

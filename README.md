# Reflector

Reflector is a WebGL 2 game and lighting experiment built with Three.js. Each of its five half-planets has an independent gravity vector and a surface wave field.

**[Play online on a phone or computer](https://cnmoro.github.io/wave_reflections/)** · [Wave lighting vs. ray casting](#how-wave-lighting-works) · [GPU timings](#gpu-benchmarks)

- **Requirements** — WebGL 2, floating-point render targets and hardware acceleration.
- **Offline build** — [Reflector.html](Reflector.html) bundles the game, assets and optional path tracer.
- **Windows development launcher** — [Play.cmd](Play.cmd) runs the source with Node.js 20 or newer.

![Vesper landing site](docs/vesper.jpg)

## Play

Activate each relay with **Pulse** (**Q**) within 7 m. Once the relay turns cyan, use **Hop** (**E**) within 3.35 m. The approach angle affects the phase offset transferred to the next planet. Returning to Vesper completes the route. Falling off the rim resets the player to the current landing site.

Touch controls support portrait and landscape. Drag the left stick to walk, push to the edge to sprint and drag the scene with a second finger to aim. **Jump**, **Pulse** and **Hop** are on-screen buttons. The pause menu includes a position reset. Mobile rendering uses lower shadow and reflection resolutions.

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

[Planar reflection](docs/rim.jpg) · [Planet transfer](docs/crossing.jpg) · [Signed amplitude](docs/wave-lab.jpg)

## How wave lighting works

Reflector computes local illumination on each planet’s surface with a 2D finite-difference wave solver. Three.js rasterizes the 3D scene. Shadow maps determine sun visibility, and [planar reflection cameras](src/reflections.js) render neighbouring planets on wet surfaces. Nearby reflections update every frame. Distant reflections use cached views prioritized by camera displacement and age.

### Ray casting vs. wave propagation

| Property | Basic ray casting | Reflector wave solver |
| --- | --- | --- |
| Computation | Intersect a ray with geometry and select the nearest hit. | Update a persistent field on a grid in the planet’s local coordinates. |
| Direct lighting | A shadow ray tests visibility between a surface point and a light. | Four continuous emitters inject amplitude into the grid. |
| Obstacles | An intersection before the light blocks that direct path. Reflected paths require additional rays. | Zero-amplitude boundaries reflect waves. Propagation around edges produces diffraction. |
| Interference | A visibility test carries no phase information. | Complex amplitudes add at each cell, producing constructive and destructive interference. |
| Update cost | Each additional sample or bounce requires further intersection tests. | Each step reads four neighbours per active cell. Propagation over longer distances requires more steps. |

### Field update

Each playable disk spans 52 m on a 384 × 384 grid (13.54 cm per cell). The [GLSL solver](src/field.js) rotates three `RGBA16F` textures through the previous, current and next states. The `RG` channels store the real and imaginary components of the combined lamp field. The `BA` channels store the independent suit pulse.

The shader applies a five-point finite-difference stencil to each component of the current state `u`.

```text
laplacian = north + south + east + west - 4 * u
next = (2 * u - (1 - loss) * previous + 0.4489 * laplacian) / (1 + loss) + drive
```

- `0.4489` is the squared Courant number (`0.67²`). At 180 steps/s, the nominal propagation speed is 16.3 m/s.
- `loss` increases across the outer 3 m of the disk to attenuate outgoing waves.
- `drive` injects the lamp signals and a 50-step pulse into their respective channels.

The solver continuously updates the active planet’s field. During transfers, both the departure and destination fields advance. Other planets retain their last computed state.

### Shading and relay phase

1. `meterShader` computes lamp energy (`R² + G²`) and pulse energy (`B² + A²`) per cell, then averages each over 4 × 4 blocks. Phase differences between adjacent cells provide a directional estimate.
2. `integrateShader` applies a separable Gaussian filter to the 96 × 96 output. Filtering energy preserves interference within each cell while reducing visible fringes across the surface.
3. The [material shader](src/light.js) samples the filtered map in local surface coordinates for diffuse and specular lighting. The contribution decays exponentially with height above the disk.

The [relay](src/main.js) samples the unfiltered pulse at two receiver strips six cells apart. `Field.receiverLag()` computes their phase difference as `arg(Σ conj(left) × right)`. The destination planet applies this angle as a phase offset to one relay emitter.

## Wave lab

Open **Wave lab** with **L** or the waveform button. **Show signed amplitude in slow motion** reduces the simulation rate to 24 steps/s. Amber and blue encode opposite signs of the lamp field. Green indicates the suit pulse. The lab also provides an overhead view, wavelength control and manual pulse emission.

### GPU benchmarks

**Compare 2D rays** runs both shaders on the same 384 × 384 grid. The [2D ray tracer](src/field.js) samples 1, 8 or 64 directions per active cell. Each path tests 12 circular obstacles and four lamps, with up to two specular reflections. The wave pass advances three steps from an existing field. Both passes include the same spatial filter.

| GPU work on Vesper | Wave solver | 1 ray per cell | 8 rays per cell | 64 rays per cell |
| --- | ---: | ---: | ---: | ---: |
| Lighting update with filter | 0.03077 ms | 0.02467 ms | 0.08127 ms | 0.47731 ms |
| Full game frame | 2.386 ms | — | — | 2.859 ms |

Values are medians of nine GPU timings on an RTX 5060 Ti at 1920 × 1080. A single ray per cell had the lowest lighting cost. At 64 rays per cell, the wave solver achieved a **15.51× speedup for lighting** and a **1.20× speedup for the full frame**, including shadows, reflections and rasterization.

A separate cold-start measurement took 3.921 ms for 574 steps across the grid. The two algorithms differ in propagation delay, interference and sampling noise. The timings do not establish equivalent image quality.

**Compare full 3D path tracing** benchmarks a separate [WebGL path tracer](src/reference.js) on a static scene snapshot. The timed pass adds one sample per pixel with three bounces. The preview accumulates 12 samples per pixel. Geometry preparation and shader compilation are excluded.

[Methodology and limitations](docs/lighting.md) · [Raw GPU measurements](docs/measurements.json)

## Development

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

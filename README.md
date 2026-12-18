# Reflector

A third-person expedition across five half-planets. A pulse sent on one world changes the lighting on the next.

**[Play online on a phone or computer](https://cnmoro.github.io/wave_reflections/)**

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

## Wave lab

Each visible disk reflects the surrounding scene, including other half-planets. Walk beyond the first gate toward Vesper’s open rim and look slightly right to see Cinder’s orange edge in the wet rock. Light from the beacons and suit pulse comes from the simulated waves. Normal shading averages their energy so individual interference bands stay out of view.

**L** opens the lab. Try the overhead view and slow signed amplitude together. Vary wavelength or emit a pulse. The amber and blue bands show opposite signs of the continuous field. The green component tracks the suit pulse. Closing the lab restores normal speed and shading.

**Compare 2D rays** times two ways of lighting the surface. **Compare full 3D path tracing** builds a static copy of the current scene and traces it at the game's drawing resolution. Expect a short pause while geometry and shaders are prepared. The traced preview accumulates 12 samples per pixel. Both tests use WebGL shaders.

See [the experiment, measured timings and limitations](docs/lighting.md) and [the raw measurements](docs/measurements.json).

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

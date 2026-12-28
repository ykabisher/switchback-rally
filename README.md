# Switchback Rally

[**Play in your browser**](https://ykabisher.github.io/switchback-rally/)

A single-player 3D kart racer for your browser. Race three rivals over three laps of Sunset Canyon, chain drift boosts, take dirt shortcuts, and beat your best lap.

![Four karts racing through Sunset Canyon](docs/race.jpg)

Play in a WebGL 2 browser on a phone, tablet or computer. Touch controls appear automatically on touch-first devices. Both portrait and landscape work. Landscape gives you a wider view of the track.

## Controls

| Action | Touch | Keyboard | Standard gamepad |
| --- | --- | --- | --- |
| Select difficulty or menu action | Tap arrows or buttons | Arrows | Stick or D-pad |
| Confirm | Tap a button | Enter | A |
| Accelerate | Automatic | W or ↑ | RT |
| Brake | Hold Brake | S or ↓ | LT |
| Steer | Hold or slide between arrows | A/D or ←/→ | Left stick |
| Drift and release | Hold Drift while steering, then release | Space | A |
| Spin after takeoff | Tap Spin in place of Drift | Tap Space | Tap A |
| Use item | Tap the pickup above Drift | X | X |
| Pause or resume | Tap pause or Resume | Esc | Menu |
| Music | Music icon on title screen | M | Music icon on title screen |

On touchscreens, steer with your left thumb and use your right thumb to brake, drift or activate a pickup. Release Drift when the meter turns gold to boost. On devices with multiple inputs, use the keyboard or gamepad to hide touch controls and take over acceleration. Tap the screen to switch back.

Press a button to wake a connected controller. Losing window focus pauses driving, rivals and timing until you resume. Sound, music, best lap, paint and difficulty are saved in this browser.

## Run locally

Run `python serve.py --open` from this folder with Python 3.10 or newer. If the server is already running, open [Switchback Rally](http://127.0.0.1:8175/). To use another port, run `python serve.py --port 8200 --open`. Press Ctrl+C in the server terminal to stop it.

The launcher serves the `game` folder over loopback. The game has no build step or external runtime requests.

## First race

Bolt drives the Kestrel against Patch, Echo and Vela. Each lap is 2.48 km. Three laps cover 7.44 km and take about three minutes.

Select Normal and press Enter or A. Accelerate during the countdown. Stay left of the dirt split on the first lap. Once the road bends right, hold right and drift together until the meter turns gold, then let go of drift. The kart straightens and gets a speed boost. The first ramp is just past the merge. Tap Space or A after leaving the ramp for a 360° spin and a boost when you land. Pick a lane through the icons ahead, then press X to use your item. Try the dirt route on lap two by driving close to the right rail at the first fork, following the amber posts.

Each wheel has its own spring and damper. The wheels extend in flight, compress on impact and settle on asphalt. The kart leans under braking and acceleration, and the rear tires encounter the same rough ground as the front ones. Boosted landings compress the springs more than slow ones.

Steering is track-relative. Small stick inputs give finer control at speed. Turn against a drift to catch the slide, then release drift to regain grip. The kart follows the course heading, and you control its line, speed and slide. The banking pulls you toward the outside of bends. Scraping rails costs speed. Follow close behind another kart to gain speed in its slipstream. Bumps transfer speed and push both karts apart. Rivals use short boosts to pursue a breakaway. Orange dots on the minimap mark the seven jumps.

Watch for triangular signs before each of the eleven hazard zones. Sand slows you down, oil makes it harder to steer for about a second, and rolling rocks break on impact and knock you off line. The layout changes on restart, so you can learn the safe lines over three laps. Take the middle shield in the first pickup row and press X before the sand near 395 m.

The climb enters Red Narrows at 1.51 km. Watch for a rolling rock between the cliffs. A jump follows on the open ridge before the illuminated tunnel from 1.90 to 2.06 km. Leave room for an oil slick inside the tunnel.

Each of the eleven pickup rows offers three different items. Steer through one icon and press X when ready. You can carry one item at a time.

| Icon | Effect |
| --- | --- |
| Cyan shield | Repels rivals and prevents hazard, rail and dirt penalties for five seconds |
| Gold lightning | Nitro boosts your speed for 2.2 seconds |
| Violet star | Pulse knocks rivals within 31 m aside and gives you a short boost |

## Credits and licensing

The [MIT license](LICENSE) covers the original source code and its documentation. Artwork, screenshots, music, and sound files are excluded from that grant.

The racing models and course meshes are procedural. The title and loading artwork and the rock and road textures were generated for the game. The instrumental score and engine, boost, and tire samples were made with OpenAI Sound.

- Three.js r170 is bundled under its [MIT license](game/vendor/three.LICENSE).
- Barlow, Barlow Condensed, and Racing Sans One are bundled under the SIL Open Font License 1.1. See the notices for [Barlow](game/vendor/barlow.LICENSE), [Barlow Condensed](game/vendor/barlowcondensed.LICENSE), and [Racing Sans One](game/vendor/racingsansone.LICENSE).

## GitHub Pages

In the GitHub repository, select **Settings → Pages → Source → GitHub Actions**. The [Pages workflow](.github/workflows/pages.yml) publishes `game/` on pushes to `main`. To deploy right after enabling Pages, run **Deploy Switchback Rally to GitHub Pages** from the Actions tab. The deployment displays the play URL when it finishes.

## Testing

- `node tests/race.mjs` checks race logic and driver glances with Node 22.12+. `node tests/geometry.mjs` checks for invalid coordinates and prints model triangle counts.
- `node tests/handling.mjs` checks track length, slow and boosted jump landings, every pickup lane, braking, slipstream, collisions, hazard immunity, steering response and suspension travel.
- With Playwright available to Node and Chrome installed, start the server on the default port. Run `node tests/play.cjs` for an accelerated three-lap browser test using keyboard and simulated Gamepad API inputs. Run `node tests/preview.cjs` for a real-time launch and pause check. Run `node tests/arcade.cjs` for deterministic browser checks of jumps, spins, power-ups, hazards and contact effects. These write screenshots in `tests/`.
- With the same browser setup, `node tests/touch.cjs` checks simultaneous touches, sliding between arrows, drift boosts, braking, cancelled input, item use, spins, pause, restart, race completion and phone and tablet layouts.
- `node tests/scenery.cjs` captures 13 chase-camera views around the circuit and checks for shader errors.
- `node tests/studio.cjs` captures kart and podium close-ups, `node tests/look.cjs` checks selected viewpoints, `node tests/clearance.cjs` reports rock and pebble vertices above the course, and `node tests/mix.cjs` checks sound decoding and levels.
- For a physical pad check, confirm stick centering, analog triggers, A-button drift release and Menu pause. Boost and hard impacts request vibration when supported by the pad and browser.

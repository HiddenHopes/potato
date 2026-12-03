# Spud Strike 🥔

A browser-based multiplayer first-person shooter where you play as an armed potato, or any of 29 other vegetables and fruits.
Built with Node.js (WebSocket game server) and Three.js (browser client). All art and sound are generated in code, so there are no image or audio files.

- **Repository:** https://github.com/HiddenHopes/potato
- **Hosting:** Render (free plan) runs everything: the page and the game server. Vercel is optional (see [Deploy](#deploy)).

---

## Contents

1. [Run locally](#run-locally)
2. [Rooms and share links](#rooms-and-share-links)
3. [Deploy](#deploy)
4. [Features](#features)
5. [Controls](#controls)
6. [How it works](#how-it-works)
7. [Server-side checks](#server-side-checks)
8. [Project layout](#project-layout)
9. [Testing](#testing)
10. [Change history](#change-history)
11. [Known limits and ideas](#known-limits-and-ideas)

---

## Run locally

```bash
npm install
npm start
```

Open http://localhost:3000. When it starts, the server prints your network addresses, e.g. `http://192.168.x.x:3000`. Friends on the same network use those addresses.

If port 3000 is taken by another app, pick another port:

```bash
# Git Bash
PORT=3001 npm start
# PowerShell
$env:PORT=3001; npm start
```

### Environment variables

| Variable | Purpose |
| --- | --- |
| `PORT` | Server port (default 3000; Render sets this automatically) |
| `ROUND_TIME` | Override round length in seconds (useful for testing) |
| `DEBUG_HOOKS=1` | Enables a test-only teleport message. **Never set this on a public server** |
| `GAME_SERVER_URL` | Only for the optional Vercel build: the address of the game server |

Add `?debug` to the page address to expose the client state as `window.__spud` for automated tests.

---

## Rooms and share links

- **PLAY** joins a public Quick Play match in the selected mode and map, filled with bots.
- **Map:** pick one of the 5 maps to play it every round, or **All maps** for a new map each round. The menu background shows the selected map.
- **Play with friends:**
  - Type a room name (e.g. `testroom`) and click **Create room**. Leave the name blank for a random 4-letter code.
  - **Join room** only joins rooms that already exist. A wrong name shows a clear "not found" message.
- Every room has a link: `https://<your-site>/<room>`, e.g. `https://<your-site>/testroom`.
  - Opening a link shows a "You've been invited to testroom" banner and a **JOIN ROOM** button.
  - Opening a link for a room that doesn't exist yet creates it, so you can make up a name and send it straight away.
- While you play, the address bar shows the room link. The invite link and a **Copy** button are on the *Click to play* and pause (Esc) screens.
- Room names are 2–24 letters, numbers, `-` or `_`, and are not case-sensitive. `css`, `js`, `vendor`, `shared`, `index`, `favicon`, `api` and `health` are reserved.
- **Bots:** private rooms have **no bots** unless the creator ticks *Fill with bots* when creating the room. The setting is fixed when the room is created.
- Private rooms stay open for **10 minutes** after the last player leaves, so the link keeps working if the host refreshes or steps away. Public rooms close as soon as they are empty.
- Up to 12 players per room. A room keeps its own mode and map setting. Your selection only applies when you create the room.
- Opening a room link shows who is already inside (players and bots), plus the room's mode and map, before you join.

---

## Deploy

### Render (recommended, and all you need)

`server.js` serves the page and runs the game, so a single Render service is a complete deployment.

1. Push the project to GitHub. Use `git push`, not the GitHub website's upload: the web upload skipped the `public/`, `shared/` and `scripts/` folders once and the server crashed with `Cannot find module .../shared/constants.js`.
2. On Render, go to **New → Blueprint**, pick the repository and apply. [render.yaml](render.yaml) creates a free Node web service (`npm install` / `npm start`, Node 22, health check at `/health`).
3. Open `https://<your-render-address>/health`. It should show `{"ok":true,"rooms":0}`.
4. Play and share links like `https://<your-render-address>/testroom`.

To update the game:

```bash
git add .
git commit -m "Describe the change"
git push
```

Render redeploys automatically.

Things to know about the free plan:

- The server sleeps after about 15 minutes without visitors. The first visitor afterwards waits up to a minute while it wakes.
- Rooms live in memory, so a redeploy or restart ends all running games.
- You can add a custom domain under **Settings → Custom Domains** in Render.

### Vercel (optional)

Vercel can't run the game server, because its functions stop after each request and can't keep WebSocket connections open. It can only host the page, which then connects to the game server on Render. The one benefit is that the menu loads instantly while a sleeping Render server wakes up, with a "Waking up the game server…" message.

1. Deploy to Render first (above).
2. On Vercel, go to **Add New → Project** and import the same repository. Leave Framework Preset as **Other**; [vercel.json](vercel.json) sets the build.
3. Add the environment variable `GAME_SERVER_URL` set to the Render address, with no trailing `/`, e.g. `https://spud-strike.onrender.com`. Then deploy.
4. Share `https://<project>.vercel.app/testroom`.

How it works:

- `npm run build:vercel` ([scripts/build-vercel.mjs](scripts/build-vercel.mjs)) copies `public/`, `shared/` and the Three.js files into `dist/`.
- It writes `dist/config.js` with the game server address.
- The build fails with a clear message if `GAME_SERVER_URL` is missing or invalid.

---

## Features

- **Online multiplayer** with rooms: Quick Play (public) or named private rooms with shareable links, up to 12 players
- **Bots** fill Quick Play rooms to 6 players, so you can play solo. Bots in private rooms are optional
- **Bot difficulty**, picked on the menu: Easy, Normal, Hard or Expert. It changes how fast bots react and turn, how far they see, their accuracy and headshot rate, whether they throw grenades, how well they spot hidden players, and whether they retreat into a bush to heal. Quick Play only matches you into rooms with the same difficulty
- **3 game modes**:
  - Free For All (first to 25)
  - Team Mash: Mashers vs Fryers (first to 50)
  - Hot Spot: hold the moving zone (first to 120)
  - Rounds last 8 minutes.
- **6 weapon classes + sidearm**:
  - Spud Rifle (assault rifle)
  - Mash Blaster (shotgun)
  - Peeler .50 (sniper with scope)
  - Fry Sprayer (SMG)
  - Russet Ranger (marksman rifle)
  - Spudzooka (explosive rockets)
  - Tot Pistol (sidearm)
- **Hot Potato grenades**, melee, headshots, damage falloff, aim-down-sights, recoil and spread
- **Gun handling:** every weapon has its own aim-down-sights speed, spread, bloom (spread that grows during a burst and recovers when you pause) and recoil (`adsTime`, `bloom`, `kickV`, `kickH`, `recover`, `vmKick` in [constants.js](shared/constants.js)):
  - The first shot of a burst is the most accurate. Automatic guns climb and sway in a steady, learnable pattern. Pulling the mouse (or finger) down against the climb cancels it, and when you stop firing the view settles back to where you were aiming
  - Scoped weapons are only accurate once fully scoped in. The shotgun fires a fixed pattern (one pellet in the centre, an inner and an outer ring), so the same aim always does the same damage
  - The crosshair gap is exactly the edge of the spread cone on screen, and bullets go exactly where the crosshair is on the frame you click
  - Raw mouse input (no OS acceleration) where the browser allows it, instant hit markers that the server then confirms, and the gun model sways behind fast turns
- **Kill streaks**: 3 kills Crispy Skin (+50 shield), 5 kills Hot Fries (rapid fire), 8 kills Golden Spud (heal, shield, speed)
- **Ammo and grenade pickups**, health regeneration, spawn protection (2.5 s), rocket and grenade knockback, 5 s respawn timer
- **Safe until you start:** after joining (or while the *Click to play* card is up) nobody can hurt you, and you can't hurt anyone, until you click or tap to play. Other players see you as 💤 *joining*
- **Hiding places:** every map has bushes, tall grass, hedges, steam clouds, desert brush or snowy shrubs. Inside one, enemies can't see your name tag beyond a few metres and bots struggle to spot you. Shooting, throwing or meleeing reveals you for 1.5 s. The leaves rustle and shake when someone moves through them
- **Funny deaths:** every fruit and veg falls apart in its own way, with its own kill line and sound. A potato bursts into fries and a mash pile with butter, a tomato splats, an onion makes the killer's eyes water, a watermelon cracks into halves and seeds, a pineapple's crown launches into the sky, a banana leaves a peel that makes anyone who runs over it slip, an apple leaves a core with a worm, a roasted pepper makes the killer's screen spicy, and a jackfruit stinks up everyone nearby (see [deathfx.js](public/js/deathfx.js))
- **Mobile and tablet play:** touch controls with a floating joystick, drag-to-look, fire buttons that also steer, aim toggle, jump, reload, swap, throw and melee, plus menu, scoreboard and chat buttons. Fullscreen and a "rotate your phone" hint. Pick touch controls *Auto/On/Off* and the look sensitivity in Settings
- **30 playable characters**, picked on the menu under *Veggies* and *Fruits*, with a live 3D preview:
  - Veggies: Potato, Tomato, Onion, Carrot, Cucumber, Eggplant, Okra, Spinach, Cabbage, Cauliflower, Broccoli, Bell Pepper, Pumpkin, Radish
  - Fruits: Apple, Banana, Mango, Orange, Grapes, Watermelon, Pineapple, Papaya, Guava, Pomegranate, Strawberry, Jackfruit, Lychee, Coconut, Lemon, Lime
  - Most characters have colour varieties (for example red, yellow, green and orange bell peppers). Plus 8 hats; a hat replaces leafy tops and stems.
  - Every character is scaled to the same size and uses the same hitbox, so the choice is cosmetic and fair.
- **5 maps**, chosen on the menu:
  - Spud Farm: open fields, barns and watchtowers
  - Fry Factory: catwalks, vats and containers
  - Tater Town: houses with walkable rooftops and a market plaza
  - Chip Canyon: desert mesas joined by a high bridge
  - Frosty Freezer: ice blocks, snow forts and towers
- **Graphics:** gradient sky with sun glow, drifting clouds, a mountain ring and themed scenery outside each arena (trees, houses, chimneys, mesas, pines), soft shadows and filmic tone mapping
  - Physically based materials with image-based lighting (a generated environment map per map), bump-mapped textures, bevelled blocks with baked ambient occlusion, grass tufts and pebbles, and floating particles (pollen, steam, dust, snow)
  - Characters with clearcoat/sheen skins, eyes that blink, brows, cheeks, shoes and a walk cycle. Detailed guns (rails, scopes, magazines, grips)
  - Effects: fireballs, smoke and shockwaves, glowing tracers, bullet holes, juice-coloured hit bursts, landing dust
  - **Graphics quality** setting (Low / Medium / High): resolution, shadows, grass and particles. Phones default to Medium
- **HUD extras:** a rotating minimap, a red crosshair over enemies, a low-health heartbeat, a "Hidden" badge with a leafy vignette, and +10 score pops
- **Player list:** an always-visible list of everyone in the room (score, bots, teams, who's dead) in the top-left, plus a larger list in the Esc menu
- Kill feed, scoreboard (Tab), chat (Enter), hit markers, damage direction, death cam, end-of-round results, then the next map after 12 s
- Settings (also on the main menu): mouse and touch sensitivity, field of view, volume, graphics quality and touch controls (saved in the browser)

---

## Controls

| Key | Action |
| --- | --- |
| WASD | Move |
| Space | Jump |
| Mouse / Left click | Aim / shoot |
| Right click | Aim down sights / scope |
| R | Reload |
| Q, 1, 2, mouse wheel | Swap primary / pistol |
| E | Throw a Hot Potato |
| F | Melee |
| Tab | Scoreboard |
| Enter | Chat |
| Esc | Menu: settings, invite link, players and **Leave game** |

**On a phone or tablet** (turn it sideways):

| Touch | Action |
| --- | --- |
| Left half of the screen | Joystick: it appears where your thumb lands |
| Drag on the right half | Look around |
| FIRE (right, big) | Shoot. Hold and drag to steer while shooting |
| FIRE (left) | Shoot with the left thumb |
| Aim | Toggle aim down sights / scope (look is slower while aiming or over an enemy) |
| Jump, Reload, Swap, Throw, Melee | As on the keyboard |
| ☰ 🏆 💬 | Menu, scoreboard, chat |

---

## How it works

- **One Node process** ([server.js](server.js)) does two jobs:
  - It serves static files: `/` and `/<room>` → `public/index.html`, `/vendor/` → Three.js, `/shared/` → shared code, and `/health`.
  - It runs a `ws` WebSocket server on the same port.
- **Rooms** run in memory:
  - Each room simulates the game at **30 ticks per second** and sends position snapshots about **20 times per second**.
  - The server is authoritative for health, damage, kills, projectiles (grenades bounce, rockets explode), pickups, scoring, game modes and bots.
- **Shared code** ([shared/](shared/)) runs on both server and client:
  - Weapon stats and rules ([constants.js](shared/constants.js)).
  - Map geometry as axis-aligned boxes ([maps.js](shared/maps.js)).
  - Movement, collision with step-up, raycasts and the body/head hit spheres ([physics.js](shared/physics.js)).
- **Client** ([public/js/main.js](public/js/main.js)):
  - Movement is predicted locally and sent to the server.
  - The server sends snapshots every tick (30 per second), each stamped with the server time. Other players are placed on that timeline (not by when packets arrive) and drawn a little in the past: about 1.6 snapshot gaps plus the measured network jitter, usually 60–110 ms. If a snapshot is late, they keep moving along their last path for up to 100 ms.
  - When frames get slow (under about 45 fps for 1.5 s), the game lowers the render resolution in steps, and raises it again when there is headroom.
  - The client checks for hits first, then the server re-checks every hit ([Server-side checks](#server-side-checks)).
  - The first-person gun is drawn in a separate pass so it never clips into walls.
- **Generated assets:**
  - Textures are drawn on canvases.
  - The potatoes, hats and guns are built from Three.js shapes ([models.js](public/js/models.js)).
  - All sounds are synthesized with Web Audio ([audio.js](public/js/audio.js)).
- **Game server address:** the client reads it from [public/config.js](public/config.js). An empty value means "same site". The Vercel build replaces this file. Before connecting, the client calls `/health` to wake a sleeping server.

### Network messages

All messages are JSON with a `t` (type) field.

| Direction | Types |
| --- | --- |
| Client → server | `join` (name, colour, hat, weapon, mode, plus `room` / `create` / `bots` / `difficulty`), `ready` (the player clicked or tapped to start), `st` (movement state), `shot` (with `o`, the eye position, and `rt`, the server time the shooter was seeing), `rocket`, `nade`, `melee`, `respawn`, `loadout`, `chat`, `pong`, `leave`, `dbg_tp` (test only) |
| Server → client | `welcome` (now with `bots` and `difficulty`), `s` carries `st` (server time), `ready` (a player started), `err`, `pj` / `pl` (player joined / left), `s` (snapshot), `spawn`, `hurt`, `hitc` (hit confirm), `kill`, `perk`, `boom`, `fx`, `pick`, `inv`, `ammo`, `tp` (movement rejected, snap back), `chat`, `board`, `end`, `round`, `hillmove`, `ping` |

Snapshot player entries end with `ready` (index 12) and `hidden` (index 13). `kill` carries the victim position `p` so every client can play the death effect in the right place.

---

## Server-side checks

The server validates what clients send:

- **Hits** are re-checked with lag compensation. The server keeps about one second of position history per player. Each shot says which moment the shooter was seeing (`rt`), so the server rewinds the target to exactly that moment (and one or two ticks either side for timing jitter) and checks that the shot passed through it, with no wall in the way. Shots at where someone *used to be* are refused. Headshots only count if the shot crosses the head. Teammates can't be damaged.
- **Shot origin:** shots fire from the shooter's camera position if it is within 1.6 m of where the server has them and not through a wall; otherwise from the server's position.
- **Ammo** is tracked per life, so a client can't fire more rounds than it owns. Pickups top it up.
- **Fire rate**, melee rate and grenade count are enforced. Each weapon slot books one full interval per shot and a shot may arrive a little early (network jitter), so honest players are never refused but firing faster than the gun for more than a moment is.
- **Movement** is speed-checked, with allowance for jumps, explosions and the Golden Spud boost. Teleports and positions inside walls are rejected and the client is snapped back.
- **Not started yet:** a player who hasn't sent `ready` can't move, shoot, throw, melee, pick things up or hold the hill, and can't be damaged.
- **Hidden** is decided by the server (inside a hiding place and no attack for 1.5 s), so bots and other players get the same answer.
- Names, room names and all message fields are validated. Messages are limited to 16 KB.

---

## Project layout

| Path | What it is |
| --- | --- |
| [server.js](server.js) | HTTP static server, `/health`, room links, WebSocket rooms, combat validation, projectiles, pickups, game modes, bots |
| [shared/](shared/) | Code used by both server and client: rules, weapon stats and bot difficulty, maps and hiding places, collision and raycasts |
| [public/index.html](public/index.html) | Page markup: menu, HUD, overlays (click to play, pause, death, end of round) |
| [public/css/style.css](public/css/style.css) | Potato-brown theme, menu, HUD and invite styles |
| [public/js/main.js](public/js/main.js) | Game client: menu, networking, rooms and invites, movement, weapons, effects, HUD |
| [public/js/models.js](public/js/models.js) | Generated textures, environment maps, map meshes, characters, hats, guns, pickups, hiding places, ambient particles |
| [public/js/deathfx.js](public/js/deathfx.js) | Per-character funny deaths: kill lines, splats, chunks, seeds, peels and screen gags |
| [public/js/touch.js](public/js/touch.js) | Touch controls: joystick, look, buttons |
| [public/js/audio.js](public/js/audio.js) | Synthesized sound effects |
| [public/config.js](public/config.js) | Game server address (empty = same site) |
| [render.yaml](render.yaml) | Render Blueprint for the game server |
| [vercel.json](vercel.json), [scripts/build-vercel.mjs](scripts/build-vercel.mjs) | Optional Vercel page hosting |

---

## Testing

There is no automated test suite in the repository. These checks were run during development with Node scripts and headless Chrome (puppeteer-core, kept outside the project):

- **Server, run from Node:** bots spawn, move and kill each other. Grenades explode. Hot Spot state is broadcast.
- **Two browsers, two players:**
  - Players see each other.
  - A 30 m teleport is rejected and snapped back.
  - A fake "headshot" aimed at the sky is rejected (target stays at 100 HP).
  - A real rifle burst kills, and the kill shows in the kill feed.
  - Respawn works.
  - Round end shows the results screen, then the next map starts with both players.
- **Rooms and links:**
  - Joining after the creator left (the original "Room not found" bug).
  - Links like `/testroom` and `/TestRoom/`, case-insensitive names, and reserved or invalid names.
  - The Copy button and toast.
  - The invite banner, rejoining with the Join box, and the "not found" message.
- **Bots:** private rooms (link, Create unticked, a friend joining) have 0 bots. Create with the box ticked and Quick Play have 5 bots plus the human.
- **Vercel-style split:** the built page served from one port and the game server on another. The full room-link test passed with no page errors.
- **Safe until you start:** an Expert Quick Play room, the player standing at spawn without sending `ready` for 15 s: 0 damage. After `ready`: hit 8 times and killed twice in 30 s. Snapshots show `ready` going 0 → 1.
- **Hit registration** (a Node client that tracks snapshots like the browser and fires at bots it can see): every hit check passed at 0 and 160 ms round trip in a server-side count. Seen from the client, 100% / 96% / 88% of shots were confirmed at 0 / 160 / 300 ms; the rest hit bots that another test client killed first. Shots at positions 450 ms old were refused unless the target was still on that line.
- **Fire rate:** SMG, rifle and DMR fired at their exact rates with 0–60 ms random delays: 120 of 120 shots accepted. Firing 1.6× too fast: the extra shots were refused.
- **Server tick:** snapshots arrive every 33.3 ms (they were 46–48 ms on Windows before the loop fix).
- **Mobile:** headless Chrome emulating an 844×390 landscape phone with touch: the touch layout shows, tapping the card starts the game, no page errors. The desktop page also loads and enters a game with no errors.

Not yet confirmed:

- Real mouse play with pointer lock in a normal (non-headless) browser.
- Team Mash and Hot Spot played in browsers. Hot Spot scoring was only checked from Node.
- Touch controls on real phones (iOS Safari and Android Chrome), and frame rate on low-end phones.

---

## Change history

1. **First version:** an original potato-themed FPS in the same genre as online egg shooters, with its own names, maps, models and sounds. It included rooms (Quick Play and private codes), bots, 3 modes, 7 weapons, grenades, melee, streaks, pickups, 2 maps, customisation, HUD, chat, scoreboard and settings.
2. **Server-side checks:** lag-compensated hit validation, a per-life ammo budget, and movement speed and teleport checks. Added `ROUND_TIME`, `DEBUG_HOOKS` and `?debug` for testing. Fixed map issues: tower stairs, stacked containers, unreachable pickups.
3. **Room join fix and share links:**
   - Rooms used to be deleted the moment the last player left, so friends got "Room not found". Private rooms now stay open for 10 minutes.
   - Added named rooms and `/<room>` share links.
   - New UI: "Play with friends" panel, invite banner, invite link with Copy on the Click to play and pause screens, toast, room label in the HUD.
   - The server prints network addresses at startup.
4. **Bots off by default** in private rooms. *Fill with bots* is now unticked and the server only adds bots when asked. Quick Play still has bots.
5. **Deployment:** added `/health`, `render.yaml`, an optional Vercel build (`vercel.json`, `scripts/build-vercel.mjs`, `public/config.js`) and the server-wake step in the client. Deployed to Render from GitHub (`HiddenHopes/potato`). Vercel turned out to be unnecessary, because Render alone serves a playable game.
6. **UI, graphics and maps update:**
   - New menu layout over a live 3D view of the selected map.
   - Weapon cards with rendered gun icons, type labels (Shotgun, Sniper rifle and so on) and stat bars.
   - Map picker with rendered thumbnails, and a "How to play" window.
   - 3 new maps (Tater Town, Chip Canyon, Frosty Freezer) and new materials (brick, cobblestone, sand, rock, snow, ice, cactus).
   - Sky, clouds and scenery.
   - HUD: player list, weapon icon, gun icons in the kill feed.
   - Esc now always opens the menu, and **Leave game** is on the Esc menu, click-to-play, death and end-of-round screens.
   - Server: rooms remember a chosen map (`map` in `join`), and `GET /api/room/<name>` returns who is in a room.
7. **Vegetables and fruits:**
   - 29 new playable characters alongside the potato (`CHARACTERS` in [shared/constants.js](shared/constants.js), models in `buildCharacter` in [public/js/models.js](public/js/models.js)).
   - Each one has its own shape, generated skin texture (stripes, seeds, dimples, scales and so on) and colour varieties. The face is placed automatically on the front of each body.
   - Character picker with rendered icons, and the `char` field in `join` and player info.
   - Bots pick random characters. Team players show a coloured ring at their feet.
   - Also fixed scenery props that could appear inside the corners of square arenas.
8. **Mobile, hiding, difficulty and funny deaths:**
   - Touch controls ([touch.js](public/js/touch.js)), fullscreen, rotate hint, safe-area support, touch sensitivity and a Graphics quality setting. A Settings button on the main menu.
   - Players are protected from the moment they join until they click or tap to play (`ready` message).
   - Hiding places on every map (`hides` in [maps.js](shared/maps.js), `hideAt` in [physics.js](shared/physics.js)). Bots use them to heal on Hard and Expert.
   - Bot difficulty (`DIFFICULTY` in [constants.js](shared/constants.js)). Bots now also throw grenades and strafe.
   - Funny per-character deaths ([deathfx.js](public/js/deathfx.js)) with new sounds, banana-peel slipping and screen gags.
   - Graphics: PBR materials and environment lighting, bevelled and bump-mapped level blocks, livelier characters, detailed guns, better explosions, minimap and HUD polish.
9. **Shooting and network feel:**
   - Per-weapon handling: aim speed, bloom, recoil patterns with recovery, first-shot accuracy, fixed shotgun pattern, exact crosshair, raw mouse input, gun sway, instant hit markers.
   - Shots use this frame's aim (they used to lag one frame behind the mouse) and keep an exact fire rate even on slow frames.
   - Snapshots every tick with server time; smooth, jitter-aware interpolation with short extrapolation; precise lag compensation with `rt` and the shooter's eye position; jitter-tolerant fire-rate check per weapon slot.
   - A fixed 30 Hz server loop that stays exact on coarse timers, and automatic resolution scaling when frames are slow.

---

## Known limits and ideas

- **Rooms are in memory and on one server:** a restart ends games, and there's no scaling across several servers.
- **Basic cheat protection only:** the checks above stop obvious cheats such as teleporting, fake hits and endless ammo. They don't stop aim assistance or wall-hacks.
- **No accounts, saved stats or leaderboards.** Profile and settings are saved only in the browser.
- **Bots are simple:** they follow waypoints, chase what they can see, shoot with limited accuracy and (on Hard and Expert) throw grenades and hide to heal.
- **Ideas:**
  - Let the room host turn bots on or off after creation.
  - Add more maps.
  - Gyro aiming on phones.
  - Remove the Vercel files if you're not going to use them.

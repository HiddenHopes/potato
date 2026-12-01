# Spud Strike 🥔

A browser-based multiplayer first-person shooter where you play as an armed potato.
Built with Node.js (WebSocket server) and Three.js (client). All art and sound are generated in code.

## Run

```bash
npm install
npm start
```

Open http://localhost:3000. To play with friends on your network, they open `http://<your-ip>:3000` (the server prints these addresses when it starts).

### Rooms and share links

- Every room has a link: `http://localhost:3000/<room>`, for example `http://localhost:3000/testroom`. Opening it shows an invite and one click joins.
- Opening a link for a room that doesn't exist yet creates it, so you can make up a name and send it straight away.
- On the menu, type a name under **Play with friends** and press **Create room** (leave it blank for a random code). **Join room** only joins rooms that already exist.
- Room names are 2–24 letters, numbers, `-` or `_`, and are not case-sensitive.
- The invite link and a **Copy** button are on the *Click to play* and pause (Esc) screens.
- Private rooms stay open for 10 minutes after the last player leaves, so the link keeps working if the host refreshes or steps away.
- Share `localhost` links only with people on the same computer. Friends on your network need your computer's IP address in place of `localhost`.
Environment variables:

| Variable | Purpose |
| --- | --- |
| `PORT` | Server port (default 3000) |
| `ROUND_TIME` | Override round length in seconds (useful for testing) |
| `DEBUG_HOOKS=1` | Enables a test-only teleport message. Never set this on a public server |

Add `?debug` to the page URL to expose the client state as `window.__spud` for automated tests.

## Deploy (Vercel + Render)

Vercel can't host the game server, because it needs a long-running process that keeps WebSocket connections open. So the work is split:

- **Render** runs `server.js`, the game server (`render.yaml`).
- **Vercel** serves the page (`vercel.json`). It is built by `scripts/build-vercel.mjs`, which points the page at Render through `GAME_SERVER_URL`.

Steps:

1. Push this folder to a GitHub repository.
2. **Render:** go to *New → Blueprint*, pick the repository and apply. Note the service URL, e.g. `https://spud-strike.onrender.com`. Open `<that URL>/health` and check that it returns `{"ok":true,...}`.
3. **Vercel:** go to *Add New → Project* and import the same repository. Under *Environment Variables*, add `GAME_SERVER_URL` set to the Render URL (no trailing slash), then deploy.
4. Share your Vercel links, e.g. `https://<project>.vercel.app/testroom`.

Notes:

- The free Render server sleeps after about 15 minutes without players. The page wakes it up automatically, but the first player may wait up to a minute.
- If you change the Render URL, update `GAME_SERVER_URL` in Vercel and redeploy.
- Rooms are kept in memory, so a server restart or redeploy ends all running games.

## Features

- **Online multiplayer** with rooms: Quick Play (public rooms) or named private rooms with shareable links (up to 12 players)
- **Bots** fill Quick Play rooms to 6 players, so you can play solo. Private rooms have no bots unless the creator ticks *Fill with bots*
- **3 game modes**: Free For All, Team Mash (Mashers vs Fryers), and Hot Spot (hold the moving zone)
- **6 weapon classes + sidearm**: Spud Rifle, Mash Blaster (shotgun), Peeler .50 (sniper with scope),
  Fry Sprayer (SMG), Russet Ranger (marksman), Spudzooka (explosive rockets), and Tot Pistol
- **Hot Potato grenades**, melee, headshots, damage falloff, aim-down-sights, recoil and spread
- **Kill streaks**: Crispy Skin (shield), Hot Fries (rapid fire), Golden Spud (heal, shield, speed)
- **Ammo and grenade pickups**, health regeneration, spawn protection, rocket/grenade knockback
- **Potato customisation**: 6 varieties (colours) and 8 hats
- **2 maps** (Spud Farm, Fry Factory) that rotate each round
- Kill feed, scoreboard (Tab), chat (Enter), hit markers, damage direction, death cam, end-of-round results
- Settings: mouse sensitivity, FOV and volume

## Server-side checks

The server is authoritative for health, damage, kills, grenades, rockets, pickups and scoring. It also validates what clients send:

- **Hits** are re-checked with lag compensation: the server keeps about one second of position history per player and confirms the shot ray actually passed through the target (and that no wall was in the way). Headshots are only granted if the ray crosses the head.
- **Ammo** is tracked per life, so a client can't fire more rounds than it owns (pickups top it up).
- **Fire rate**, melee rate and grenade count are enforced.
- **Movement** is speed-checked (with allowance for jumps, explosions and the Golden Spud boost); teleports and positions inside walls are rejected and the client is snapped back.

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
| Esc | Pause and settings |

## Project layout

- `server.js`: HTTP static server, game rooms, combat validation, projectiles, pickups, game modes, bots
- `shared/`: code used by both server and client (rules and weapon stats, maps, collision and raycasts)
- `public/`: client (`index.html`, `css/style.css`, `js/main.js` game client, `js/models.js` procedural models, `js/audio.js` synthesized sounds)

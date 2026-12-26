# Sandkeep

A castle building and siege strategy game for the phone, in the spirit of the classic desert castle games. Self-hosted on CasaOS, installable as a PWA, in English and Persian.

- Real 3D: turn and zoom the view, day and night, fire, dust and collapsing walls
- **Economy** with workers who walk every load: wood, stone, iron, pitch, dates, cheese, wheat to bread, roses to sherbet
- **Morale** from rations, tax, gardens, storytellers and sherbet
- **Castles:** walls you can stand on, stairs, gatehouses, towers, ballistas, spike pits, burning pitch, and a ring wall that plans itself
- **13 troop types**, with ladders, rams and catapults
- **Six rival lords**, each with their own castle, army and temper
- **Modes:** 12-mission campaign, 20-battle warpath, skirmish with allies, endless siege, free build
- Pause, 1x to 3x speed, automatic trading. No waiting timers, no payments, no ads

An original game. Not linked to any other game or publisher.

## Install or update on CasaOS over SSH

```bash
curl -fsSL https://raw.githubusercontent.com/navidkh/sandkeep/main/casaos/docker-compose.yml -o ~/sandkeep.yml
sudo casaos-cli app-management install -f ~/sandkeep.yml          # first time
sudo casaos-cli app-management apply sandkeep -f ~/sandkeep.yml   # update
```

Then open port 8190. In the CasaOS dashboard you can use **Custom Install**, **Import** and paste [`casaos/docker-compose.yml`](casaos/docker-compose.yml) instead. Set `PASSWORD` if the game can be reached from the internet.

Progress is saved in `/DATA/AppData/sandkeep` and shared between your devices.

## Install on the phone (PWA)

Open the address and choose **Add to Home Screen**. Full PWA install on Android and offline play need HTTPS. With Tailscale:

```bash
sudo tailscale serve --bg --https=8443 http://127.0.0.1:8190
```

and open `https://<server>.<tailnet>.ts.net:8443`. Use a different HTTPS port than 8190: on the same port Tailscale takes over the plain `http://<tailscale-ip>:8190` address and it answers with error 400.

## Release a new version

1. Raise the number in [`VERSION`](VERSION) and in `casaos/docker-compose.yml`, and commit to `main`.
2. Wait for the **Image** workflow. It tests the game and publishes `ghcr.io/navidkh/sandkeep:<version>`.
3. Run the update lines above, or change **Tag** in the app's CasaOS settings.

## Controls

One finger moves, two fingers zoom and turn. Tap soldiers, then a target. Double tap selects all of that type. On a computer: drag to select, right click for orders, wheel to zoom, WASD to move, Q/E to turn, Space to pause.

## Code

- `web/js/sim.js`: economy, movement, combat. No drawing, runs in Node
- `web/js/ai.js`: rival lords. `map.js`: map generator. `data.js`: every building, unit, lord and mission
- `web/js/models.js`: all 3D models, built in code. `render.js`: drawing. `main.js`, `text.js`, `audio.js`: screens, language, sound
- `server.js`: web server, password, save file
- `test/`: rival castles fight each other, and every map is checked

Run locally with `DATA_DIR=./data node server.js` and open port 8080. Three.js (MIT) and Vazirmatn (OFL) are included.

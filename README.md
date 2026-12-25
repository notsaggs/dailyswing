# Dailyswing

A daily grappling-hook race that runs in the browser. Everyone gets the same maps: four new ones every day.

**[Play at dailyswing.lol](https://dailyswing.lol)** or [join the Discord](https://discord.gg/9QepnaBfKx).

![Swinging through a ring in the floating town](docs/town.jpg)

| Night city | Jungle ruins |
| --- | --- |
| ![Night city](docs/night.jpg) | ![Jungle ruins](docs/jungle.jpg) |

## Features

- **Swing for speed.** A well-timed release gains more than holding forward or spamming the dash.
- **Four new maps every day.** They open together at 00:00 UTC and you have the whole day to play them. Fourteen themes: floating town, snowy village, red canyon, neon city, jungle ruins, white islands, autumn temples, lava peaks, candy land, clockwork towers, sunken city, funfair, cargo harbor and glowing caves.
- **Live races.** See other players run the same map, and chat with them or with everyone online. You can mute anyone, and messages are not stored. Hold Tab to see who is online, where they are and their times.
- **Every map draws a difficulty.** Each theme has its own traps and boosts: pirate ships in the funfair, clocks that slam shut, a plant that bites in the caves. Easy maps have a couple and no lasers, medium ones add two or three laser gates, and hard ones have something in every stretch. Touch a beam or get caught and you blow up and go back to the last ring with the clock running. Everything follows the race clock, so it does the same thing on every try.
- **Matches with friends.** Open a private room and play up to 20 rounds on random maps (10 by default). Everyone starts at once. After finishing you can try again or watch the others until the round ends, or the host can allow one try per round. The lowest total time wins.
- **Online matches.** Join the match that is always running: five rounds on random maps against whoever is there. If you arrive halfway you race unranked and count from the next match. Only the final table matters, and nothing is stored.
- **Two leaderboards.** One per map and one for the whole day: most maps finished first, then the lowest total time. The server replays the inputs of every race before accepting its time.
- **Spectate.** Watch whoever is racing now, or the ghosts of the map's top three. An eye shows how many people are watching you.
- **Daily streak.** Finish at least one of the day's maps to keep it going.
- **Achievements.** Thirteen of them. Eight unlock something to wear, like a propeller cap, a jetpack or a wizard hat.
- **Save your race as a video.** The finish screen turns your best run into a vertical video with sound. It is made in your browser and nothing is uploaded.
- **Your own character.** Face, hair, outfit and extras.
- English and Spanish, desktop and mobile.

## Controls

| Key | Action |
| --- | --- |
| W | Move and build speed |
| Click (hold) | Swing |
| Space | Jump, and once more in the air |
| Shift or right click | Dash |
| 1 to 4, or hold E | Emotes |
| T or Enter | Chat. Press Tab to switch between your map and everyone |
| Tab (hold) | Players and their times |
| Mouse | Look |
| A / D / S | Lean, brake |
| Q / R | Back to the last ring, restart |

## Run it locally

Needs [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm start
```

Then open http://localhost:5180. Add `?mapa=noche-abc` for a random map (`barrio`, `nieve`, `desierto`, `noche`, `selva`, `islas`, `otono`, `volcan`, `dulce`, `reloj`, `mar`, `feria`, `puerto`, `hongos`).

`npm test` checks the math, the mouse filter, a match with friends, streaks and rewards, the video file and that upcoming maps can be finished.

## How it works

- `juego/` is the whole game: plain JavaScript modules and [Three.js](https://threejs.org), with no build step. The browser gets a trimmed copy of Three.js: run `npm run preparar` after using a new part of it or adding a module (`npm test` tells you if you forgot).
- `servidor/worker.js` is the online part: a Cloudflare Worker with one Durable Object for rooms and the leaderboard.
- The server creates each daily map from a random seed when the day starts, so nobody can see or practice it earlier.
- Names are unique. A name stays reserved for the player who uses it, until they change it or spend two months away.
- The simulation runs at a fixed 120 Hz with its own math functions, so a race replays identically in every browser and on the server.

File-by-file notes, in Spanish, are in [LEEME.md](LEEME.md).

## Support

If you enjoy it, you can [support me on Ko-fi](https://ko-fi.com/notsag).

## License

All rights reserved. You can read the code and run it on your own computer for personal use, but you can't host it, upload it to any platform, redistribute it or reuse parts of it in something you publish. The full terms are in [LICENSE](LICENSE).

Three.js (MIT) and the Chango, Sofia Sans, Grandstander, Bungee, Oleo Script and Jersey 10 fonts (OFL) keep their own licenses, included next to their files.

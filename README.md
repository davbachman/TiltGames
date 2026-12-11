# TiltBowl

[Play TiltBowl on GitHub Pages](https://davbachman.github.io/TiltBowl/)

A single-player 3D ten-pin game built for a phone or tablet held flat in portrait orientation.

## Playing

1. Open the game in Safari, choose a difficulty, tap **Start game** and allow motion access. Hold the screen face up with the bottom edge toward you.
2. Tap the lane or its **Tap to roll** overlay to release each ball. You can already be tilted when you tap. For a short delay, turn on the optional 3–2–1 countdown in **How to play**. Tilting never resets it.
3. Lower the far edge. Holding a tilt accelerates the ball. Leaning further increases that acceleration. Tilt a little left or right to steer, or tip back to slow down.
4. Tap or pull down **Score** for the score sheet. A strike awards the next two rolls as a bonus. A spare awards one. Totals stay blank until those rolls are known.

With motion unavailable, release the ball, then drag up and hold or use the arrow keys. The score sheet and help panel pause the game.

## Difficulty

**Medium** is selected on first load. Each game uses one difficulty for all ten frames. To switch, open **Score → New game**, pick a level and confirm. Cancel to keep your current game.

| Level | Ball diameter and pin width | Lane length | Pin bounce |
| --- | --- | --- | --- |
| Easy | Original | Original | Original |
| Medium | 10% smaller | 15% longer | Reduced |
| Hard | 20% smaller | 30% longer | Lowest |

These percentages describe the physics relative to Easy. The view fits the full lane to the available screen height while keeping its width and pin spacing the same across levels.

## Development

Use a current Node.js release. Run `npm ci`, then `npm start` for a local development server on port 3000. Run `npm test` for control, physics and scoring checks. Motion access on a phone requires HTTPS.

The Pages workflow runs on pushes to `main`. It tests the code and runs `npm run build` to generate `assets/` before publishing the static site. All runtime assets are local to the site.

The lane is shortened for visibility. Three.js uses an off-axis camera to keep the surface aligned with the screen while revealing depth. Rapier runs at 120 fixed steps per simulated second. Tilt accelerates the ball, while the pins remain on the deck until a collision. A small dead zone filters motion noise. A stalled delivery ends after 20 seconds.

Third-party software and font licenses are in [THIRD-PARTY.txt](THIRD-PARTY.txt).

# TiltBowl

[Play TiltBowl on GitHub Pages](https://davbachman.github.io/TiltBowl/)

A single-player 3D ten-pin game built for a phone or tablet held flat in portrait orientation.

## Playing

1. Open the game in Safari, tap **Start game** and allow motion access. Keep the screen face up with the bottom edge toward you through the 3–2–1 countdown.
2. Lower the far edge. Holding a tilt accelerates the ball. Leaning further increases that acceleration. Tilt a little left or right to steer, or tip back to slow down.
3. Bring the device back to level for each new ball. If you tilt during the countdown, it restarts when the device is level again.
4. Tap or pull down **Score** for the score sheet. A strike awards the next two rolls as a bonus. A spare awards one. Totals stay blank until those rolls are known.

With motion unavailable, wait for the countdown, then drag up and hold or use the arrow keys. Release to return to level. The score sheet and help panel pause the game.

## Development

Use a current Node.js release. Run `npm ci`, then `npm start` for a local development server on port 3000. Run `npm test` for control, physics and scoring checks. Motion access on a phone requires HTTPS.

The Pages workflow runs on pushes to `main`. It tests the code and runs `npm run build` to generate `assets/` before publishing the static site. All runtime assets are local to the site.

The lane is shortened for visibility. Three.js uses an off-axis camera to keep the surface aligned with the screen while revealing depth. Rapier runs at 120 fixed steps per simulated second. Tilt accelerates the ball, while the pins remain on the deck until a collision. A small dead zone filters motion noise. A stalled delivery ends after 20 seconds.

Third-party software and font licenses are in [THIRD-PARTY.txt](THIRD-PARTY.txt).

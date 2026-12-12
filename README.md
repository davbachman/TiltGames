# TiltBowl

[Play TiltBowl on GitHub Pages](https://davbachman.github.io/TiltBowl/)

A single-player 3D ten-pin game built for a phone or tablet held flat in portrait orientation.

## Playing

1. Open the game in Safari, tap **Start game** and allow motion access. Hold the screen face up with the bottom edge toward you.
2. Tap the lane or its **Tap to roll** overlay to release each ball. You can already be tilted when you tap. For a short delay, turn on the optional 3–2–1 countdown in **How to play**. Tilting never resets it.
3. Lower the far edge. Holding a tilt accelerates the ball. Leaning further increases that acceleration. Tilt a little left or right to steer, or tip back to slow down.
4. Tap or pull down **Score** for the score sheet. A strike awards the next two rolls as a bonus. A spare awards one. Totals stay blank until those rolls are known.

**On a laptop**, click **Tap to roll** once. Slide one finger up on the trackpad without pressing down. The farther you move from the ring, the steeper the tilt. Slide left or right to steer, or back toward you to slow down. A stationary pointer holds the tilt. Move the pointer back to the ring to level the lane.

A mouse works the same way. You can also use the arrow keys or drag on the screen. The score sheet and help panel pause the game.

To start over, open **Score → New game** and confirm. Cancel to keep your current game.

## Development

Use a current Node.js release. Run `npm ci`, then `npm start` for a local development server on port 3000. Run `npm test` for control, physics and scoring checks. Motion access on a phone requires HTTPS.

The Pages workflow runs on pushes to `main`. It tests the code and runs `npm run build` to generate `assets/` before publishing the static site. All runtime assets are local to the site.

The lane is shortened for visibility. Three.js uses an off-axis camera to keep the surface aligned with the screen while revealing depth. Rapier runs at 120 fixed steps per simulated second. Tilt accelerates the ball, while the pins remain on the deck until a collision. A small dead zone filters motion noise. A stalled delivery ends after 20 seconds.

Third-party software and font licenses are in [THIRD-PARTY.txt](THIRD-PARTY.txt).

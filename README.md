# TiltGames

[Play TiltGames on GitHub Pages](https://davbachman.github.io/TiltGames/)

Choose **TiltBowl**, **TiltDrive**, **TiltBoat** or **TiltBubble**. Tap the four squares in the top left of any game to return to the selector. Sound settings carry over between games on the same device.

## TiltBubble

[Play the sixteen underwater puzzles](https://davbachman.github.io/TiltGames/bubble.html)

1. Tap **Enable tilt**, allow motion access and hold your phone steady when you tap **Start puzzle**. Raise the edge you want the bubble to float toward. The gold dot shows which way the bubble will rise.
2. Collect smaller air pockets and bring one bubble with enough air to the gold ring. The meter shows the air in your largest bubble and how much the ring needs. There is no timer.
3. Hold a tilt to squeeze through narrow gaps. A pink grate splits a large bubble. The pieces respond to the same tilt, so use walls to bring them back together.
4. Watch for currents, a moving gate, a spinning paddle and a whirlpool. The vent in Breathing Room releases more air after you collect a bubble.
5. In **Deep Reef** (puzzles 9–16), touch a mint diamond to open its matching gate. If there are two diamonds, use the split bubbles to cover both at once. The gate stays open until you restart.

**Use touch** lets you drag in the direction you want to move. You can also use the arrow keys or a trackpad. Use the circular arrow to restart or pause and resume to set a new neutral angle. Tap the puzzle number to choose any maze in **Shallows** or **Deep Reef**. Your selection and solved puzzles are saved on this device.

## TiltBoat

[Race through Palm Bay](https://davbachman.github.io/TiltGames/boat.html)

1. Tap **Enable tilt** and allow motion access. Check that the gold dot responds, then hold your phone steady and tap **Start race**. The timer starts when you move.
2. Tilt toward the next gate. The boat stays centered and north stays up. Lean farther for more speed. Level out to coast to a stop. Ease off before tight turns.
3. Cross the yellow line between the buoys at each of the ten gates in order. Follow the arrow and the map to the next gate. If you miss one, you can turn around and cross it from either side.
4. Collect gold stars to take two seconds each off your time. Rocks, beaches, docks and other boats slow you down. You can pass under the bridge. Your best time is saved on this device.

Choose **Steer by touch** to drag on the water. On a computer, use the arrow keys, drag with the mouse or slide on a trackpad. Pause with the top-right button or Escape to restart or resume. Resuming sets a fresh neutral angle.

## TiltDrive

[Drive the coastal highway](https://davbachman.github.io/TiltGames/drive.html)

1. Hold your phone face up at a comfortable angle. Tap **Enable tilt** and allow motion access if asked. Tilt the phone and watch the gold dot move. Hold steady and tap **Start drive** to set your neutral position.
2. Tilt left or right to steer the red sports car. The farther you tilt, the faster you move sideways. You can drive anywhere across the road, including between lanes.
3. Lower the far edge to accelerate or tip back to brake. Return to neutral to straighten out and hold your speed. You can steer and adjust your speed together.
4. Dodge traffic and see how far you can go. The guardrails slow you down. A collision costs one of three hearts and gives you two seconds of protection. The game remembers your best distance on this device.

**Pause** or press Escape to take a break. **Resume** sets a fresh neutral angle. The game also pauses when you switch away.

If motion readings don't arrive, the car waits. **Retry tilt** can request the accelerometer directly. **Drive by touch** lets you drag to drive without granting motion access. Pause to switch controls.

On a laptop, use the arrow keys or move one finger on the trackpad. The ring marks neutral. Move the pointer back to the ring to cruise. You can also drag on the road with a finger or mouse and release to level out.

## TiltBowl

[Play ten-pin bowling](https://davbachman.github.io/TiltGames/bowl.html)

1. Open the game in Safari, tap **Start game** and allow motion access. Hold the screen face up with the bottom edge toward you.
2. Tap the lane or its **Tap to roll** overlay to release each ball. You can already be tilted when you tap. For a short delay, turn on the optional 3–2–1 countdown in **How to play**. Tilting never resets it.
3. Lower the far edge. Holding a tilt accelerates the ball. Leaning further increases that acceleration. Tilt a little left or right to steer, or tip back to slow down.
4. Tap or pull down **Score** for the score sheet. A strike awards the next two rolls as a bonus. A spare awards one. Totals stay blank until those rolls are known.

**On a laptop**, click **Tap to roll** once. Slide one finger up on the trackpad without pressing down. The farther you move from the ring, the steeper the tilt. Slide left or right to steer, or back toward you to slow down. A stationary pointer holds the tilt. Move the pointer back to the ring to level the lane.

A mouse works the same way. You can also use the arrow keys or drag on the screen. The score sheet and help panel pause the game.

To start over, open **Score → New game** and confirm. Cancel to keep your current game.

## Development

Use a current Node.js release. Run `npm ci`, then `npm start` for a local development server on port 3000. Run `npm test` for controls, camera, driving, physics and scoring checks. Motion access on a phone requires HTTPS.

The Pages workflow runs on pushes to `main`. It tests the code and runs `npm run build` to generate `assets/` before publishing the static site. All runtime assets are local to the site.

The menu and games have separate entry points. All four games use Three.js with an off-axis camera so the playing surface stays aligned with the screen while tilting reveals the sides of the 3D objects. TiltDrive uses a fixed 120 Hz simulation with continuous steering, a small dead zone and a shared centerline for scenery, traffic and collisions.

TiltBoat uses a 120 Hz simulation. The direction and magnitude of the input set a target heading and speed. The course, chart and collision checks use the same positions. Gate crossings are tested along the path between consecutive positions.

TiltBubble approximates a shallow water tank at 120 Hz. A spring models film compression around a firm core. Air units determine bubble area and are conserved during splits and merges. Three.js renders the maze into a texture for the bubble refraction pass. The tests replay tilt directions to solve each puzzle.

The bowling lane is shortened for visibility. Rapier runs at 120 fixed steps per simulated second. Tilt accelerates the ball, while the pins remain on the deck until a collision. A small dead zone filters motion noise. A stalled delivery ends after 20 seconds.

Third-party software and font licenses are in [THIRD-PARTY.txt](THIRD-PARTY.txt).

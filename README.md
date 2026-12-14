# TiltGames

[Play TiltGames on GitHub Pages](https://davbachman.github.io/TiltGames/)

Use a tilt-enabled phone or tablet to play. Choose **TiltBowl**, **TiltDrive**, **TiltBoat** or **TiltBubble**. Tap the four squares in the top left of any game to return to the selector. Use the speaker button to mute or enable sound across the menu and all four games. This setting is saved on your device.

To test sound, turn it off and back on with the speaker button. You should hear two rising notes. On iPhone and iPad, raise the media volume while playing. If Safari is still silent, try turning off Silent Mode.

The games synthesize sound effects in the browser. Listen for rolling balls and pin impacts in TiltBowl, engine speed and guardrail scrapes in TiltDrive, the motor and wake in TiltBoat, and water movement and bubble pops in TiltBubble.

Select **Enable tilt** and allow motion access. The game waits for a reading before you can start. If access is blocked, allow motion for this site in your browser and select **Retry tilt**.

## TiltBubble

[Play the sixteen underwater puzzles](https://davbachman.github.io/TiltGames/bubble.html)

1. Tap **Enable tilt**, allow motion access and hold your phone steady when you tap **Start puzzle**. Raise the edge you want the bubble to float toward. The gold dot shows which way the bubble will rise.
2. Collect smaller air pockets and bring one bubble with enough air to the gold ring. The meter shows the air in your largest bubble and how much the ring needs. There is no timer.
3. Hold a tilt to squeeze through narrow gaps. A pink grate splits a large bubble. The pieces respond to the same tilt, so use walls to bring them back together.
4. Watch for currents, a moving gate, a spinning paddle and a whirlpool. The vent in Breathing Room releases more air after you collect a bubble.
5. In **Deep Reef** (puzzles 9–16), float over a mint diamond to open its matching gate. If there are two diamonds, use the split bubbles to cover both at once. The gate stays open until you restart.

Use the circular arrow to restart or pause and resume to set a new neutral angle. Tap the puzzle number to choose any maze in **Shallows** or **Deep Reef**. Your selection and solved puzzles are saved on this device.

## TiltBoat

[Race through Palm Bay](https://davbachman.github.io/TiltGames/boat.html)

1. Tap **Enable tilt** and allow motion access. Check that the gold dot responds, then hold your phone steady and tap **Start race**. The timer starts when you move.
2. Tilt toward the next gate. The boat stays centered and north stays up. Lean farther for more speed. Level out to coast to a stop. Ease off before tight turns.
3. Cross the yellow line between the buoys at each of the ten gates in order. Follow the arrow and the map to the next gate. If you miss one, you can turn around and cross it from either side.
4. Collect gold stars to take two seconds each off your time. Rocks, beaches, docks and other boats slow you down. You can pass under the bridge. Your best time is saved on this device.

Pause with the top-right button or Escape to restart or resume. Resuming sets a fresh neutral angle.

## TiltDrive

[Drive the coastal highway](https://davbachman.github.io/TiltGames/drive.html)

1. Hold your phone face up at a comfortable angle. Tap **Enable tilt** and allow motion access if asked. Tilt the phone and watch the gold dot move. Hold steady and tap **Start drive** to set your neutral position.
2. Tilt left or right to steer the red sports car. The farther you tilt, the faster you move sideways. You can drive anywhere across the road, including between lanes.
3. Lower the far edge to accelerate or tip back to brake. Return to neutral to straighten out and hold your speed. You can steer and adjust your speed together.
4. Dodge traffic and see how far you can go. The guardrails slow you down. A collision costs one of three hearts and gives you two seconds of protection. The game remembers your best distance on this device.

**Pause** or press Escape to take a break. **Resume** sets a fresh neutral angle. The game also pauses when you switch away.

## TiltBowl

[Play ten-pin bowling](https://davbachman.github.io/TiltGames/bowl.html)

1. Choose **1 player** or **2 players**. Select **Enable tilt**, allow motion access and select **Start game**. Hold the screen face up with the bottom edge toward you.
2. Level your device before each ball, then lower the far edge to roll. A held tilt won’t start the next ball. For a short delay, turn on the optional 3–2–1 countdown in **How to play**.
3. Lean farther forward to accelerate. Tilt a little left or right to steer, or tip back to slow down.
4. Open **Score** for the score sheet. A strike awards the next two rolls as a bonus. A spare awards one. Totals stay blank until those rolls are known.

**Two players** share one device. Player 1 bowls with the purple ball and Player 2 uses the blue ball. Finish your frame, then pass the device when prompted. The next player selects **I’m ready** before leveling the device and tilting to roll. Each player keeps their bonus balls in frame ten. Open **Score** to compare both scorecards. The final sheet announces the winner or a tie.

The score sheet and help panel pause the game. To start over, open **Score → New game** and confirm. Cancel to keep your current game.

## Development

Use a current Node.js release. Run `npm ci`, then `npm start` for a local development server on port 3000. Run `npm test` for controls, camera, driving, physics and scoring checks. Motion access on a phone requires HTTPS.

The Pages workflow runs on pushes to `main`. It tests the code and runs `npm run build` to generate `assets/` and the publishable site in `_site/`. The build embeds the shared and game-specific CSS in each HTML page so the layout works even if stylesheet requests fail. All runtime assets are local to the site.

The menu and games have separate entry points. All four games use Three.js with an off-axis camera so the playing surface stays aligned with the screen while tilting reveals the sides of the 3D objects. TiltDrive uses a fixed 120 Hz simulation with continuous steering, a small dead zone and a shared centerline for scenery, traffic and collisions.

TiltBoat uses a 120 Hz simulation. The direction and magnitude of the input set a target heading and speed. The course, chart and collision checks use the same positions. Gate crossings are tested along the path between consecutive positions.

TiltBubble approximates a shallow water tank at 120 Hz. A spring models film compression around a firm core. Air units determine bubble area and are conserved during splits and merges. Three.js renders the maze into a texture for the bubble refraction pass. The tests replay tilt directions to solve each puzzle.

TiltBowl changes the rumble with ball speed and switches to a hollow rattle in the gutter. Rapier reports the timing, position and impulse of impacts between the ball, pins and wooden deck. Each impact excites a different set of resonances, with a short stereo echo shared across the lane. A mechanical sweep plays between deliveries.

The bowling lane is shortened for visibility. Rapier runs at 120 fixed steps per simulated second. Tilt accelerates the ball, while the pins remain on the deck until a collision. A small dead zone filters motion noise. A stalled delivery ends after 20 seconds.

Third-party software and font licenses are in [THIRD-PARTY.txt](THIRD-PARTY.txt).

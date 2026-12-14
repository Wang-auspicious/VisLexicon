# Find your next idea

The interactive opening and the 115-second film share the drawing code in `src/lib/gallery-camera.js`. Scroll in either direction or jump to one of 30 scenes. Pause suspends ambient motion. A reduced-motion preference starts the experience paused.

Drag the gallery to turn the site previews from `gallery.json`. The component sequence illustrates a scripted search through 20 different component previews. Dashboard, data visualization and globe filters keep 9, 6 and 1 matches. Source links and the presentation order live in `component-index.json`. Open the globe to drag it, change its map and city markers, or inspect the original source and license.

Taste Mode is a collection of skills for an existing coding agent. In the Run a skill scene, type a slash or select the mention icon to choose a command. Copy command includes the selected website reference. Sending the sample request starts the local redesign sequence. Commands navigate to scenes or library searches without contacting a remote agent.

The separate finished composer starts empty. Its plus button previews a local filename. Voice and dictation use example phrases without recording audio. Enter searches Components, and Shift+Enter creates another line. The blueprint uses the measured geometry in `composer-plan.json`. Select a part to inspect its properties. Tilt and separation change the drawing view only.

Scroll the channel menu or select a row to expand an example. On narrow screens the menu sits above the example. The Atlas example compares a portrait in monochrome and color. A packaged airplane, an espresso machine diagram and a storybook illustration open their corresponding prompt and source. The slide sequence demonstrates a type mask, diagonal slices and an accordion reveal. Drag the final comparison to inspect both page layouts.

## Build and check

Install the project dependencies, Chrome, FFmpeg with libx264 and AAC, and Python with NumPy and SciPy. Set FILM_BROWSER for a different Playwright channel. Start the site before capturing the detail panel. Rebuild the site after rendering to test the new player asset.

```
python scripts/film/score.py
node scripts/film/capture-detail.mjs http://127.0.0.1:5173/
node scripts/film/render.mjs --proof
node scripts/film/render.mjs
node scripts/film/check.mjs http://127.0.0.1:5173/
```

The 1920 × 1080 master in `.local/film/Taste-Mode.mp4` contains 2,760 frames at 24 fps. The smaller 1080p encode in `src/assets/film/taste-mode.mp4` loads when the viewer opens the player. The original score is synthesized at 48 kHz.

## Globe preview

The bundled example runs inside an isolated iframe. The following optional rebuild compiles the TSX in `globe.json`, checks the displayed control types against its props and embeds the dependency notices. The component uses the per-frame callback from cobe 0.6.3. Keep that version pinned for interactive rotation.

```
npm install --prefix .local/film/globe --no-audit --no-fund --ignore-scripts --legacy-peer-deps cobe@0.6.3 @react-spring/web@9.7.5 esbuild@0.25.12 react@19.2.3 react-dom@19.2.3 typescript@5.9.3
node scripts/film/build-globe.mjs
```

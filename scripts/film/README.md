# Find your next idea

The interactive opening and the 115-second film share the drawing code in `src/lib/gallery-camera.js`. Scroll in either direction or jump to one of 30 scenes. Pause suspends ambient motion. A reduced-motion preference starts the experience paused.

Drag the gallery to turn the site previews from `gallery.json`. The component search illustrates one query with 20, 9, 6 and 1 matches. Its layout studies use local photographs and a scripted selection in `component-index.json`. The final match opens the site's component detail panel with the bundled sample in `comparison.json`. Drag its divider, change the labels or inspect the source.

Type a slash in the live composer or select the mention icon to choose a command. Copy command includes the selected reference. Submit routes a search to Components or Atlas, or takes the viewer to the matching part of the demonstration. No command is sent to a remote agent. The composer blueprint uses the measured geometry in `composer-plan.json`. Select the parts to open their properties. Tilt and separation change the drawing view only.

The Atlas study reuses the image comparison. The collection files link example images with their prompts. The slide sequence demonstrates a type mask, diagonal slices and an accordion reveal. The design study uses a site reference to choose color, typography and spacing. Drag the final comparison to inspect both page layouts.

## Build and check

Install the project dependencies, Chrome, FFmpeg with libx264 and AAC, and Python with NumPy and SciPy. Set FILM_BROWSER for a different Playwright channel. Start the site before capturing the detail panel. Rebuild the site after rendering to test the new player asset.

```
python scripts/film/score.py
node scripts/film/capture-detail.mjs http://127.0.0.1:5173/
node scripts/film/render.mjs --proof
node scripts/film/render.mjs
node scripts/film/check.mjs http://127.0.0.1:5173/
```

The 1920 × 1080 master in `.local/film/Taste-Mode.mp4` contains 2,760 frames at 24 fps. The 1440 × 810 copy in `src/assets/film/taste-mode.mp4` loads when the viewer opens the player. The original score is synthesized at 48 kHz. Shallow-water light is calculated at runtime.

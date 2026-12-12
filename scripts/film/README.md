# Find your next idea

The interactive opening and the 108-second film share the drawing code in `src/lib/gallery-camera.js`. Use the native scrollbar to move forward or backward. The scene selector jumps to each of the 28 stops. Pause suspends ambient motion. A reduced-motion preference starts the experience paused.

The opening uses site previews from `gallery.json`. Drag to turn the gallery or select a site. The search shot illustrates one query with progressively narrower matches among twelve featured previews. It is a scripted selection within `component-index.json`. The lens uses the selected site or component as its subject. The settings panel shares Control and Glyph with the component detail page.

Type a slash in the live composer or select the mention icon to choose a command. Copy command includes the selected reference. Submit routes a search to Components or Atlas, or takes the viewer to the matching part of the demonstration. No command is sent to a remote agent. The composer blueprint uses the measured geometry in `composer-plan.json`. Selecting the parts opens their properties. Tilt and separation change the drawing view only.

The Atlas study demonstrates stroke drawing and scroll type scale. `collection/index.json` links the image examples, slide excerpts and code-rendered design skill examples to their original sources and site entries. The page redesign is an editorial study using site previews. Drag across the final comparison to inspect both layouts.

## Build and check

Install the project dependencies, Chrome, FFmpeg with libx264 and AAC, and Python with NumPy and SciPy. Set FILM_BROWSER for a different Playwright channel.

```
python scripts/film/score.py
node scripts/film/render.mjs --proof
node scripts/film/render.mjs
node scripts/film/check.mjs http://127.0.0.1:5173/
```

The 1920 × 1080 master in `.local/film/Taste-Mode.mp4` contains 2,592 frames at 24 fps. The 1440 × 810 copy in `src/assets/film/taste-mode.mp4` loads when the viewer opens the player. The original score is synthesized at 48 kHz. The renderer loads the same serif fonts as the site. Shallow-water light is calculated at runtime. The icon paths, lens and composer keep their respective license notices in the source.

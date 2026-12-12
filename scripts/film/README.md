# Explore

The glass archive, gallery and the 56.458-second film share a Canvas camera, a timeline and a projected three-storey studio. The web version follows native scrolling. Click the folder to open it. Drag the gallery to spin it or choose a work to bring it forward. Use the scene controls to revisit the studio. The sun and colour field illustrate a design interaction. They do not model building energy use.

## Rebuild the film

From the frontend root, install the project dependencies, Chrome, FFmpeg with libx264 and AAC, and Python with NumPy and SciPy. Set FILM_BROWSER if a different Playwright browser channel is required.

```
python scripts/film/score.py
node scripts/film/render.mjs --proof
node scripts/film/render.mjs
```

The master in `.local/film/Taste-Mode.mp4` contains 1,355 frames at 24 fps. The web copy in `src/assets/film/taste-mode.mp4` loads on playback. The score is synthesized at 48 kHz. No reference video or audio file is required.

With the app running, pass its URL to the browser check.

```
node scripts/film/check.mjs http://127.0.0.1:5173/
```

The gallery uses 24 editorial previews. See `src/assets/film/gallery.json` for the original websites. The water shader retains its MIT notice in `src/lib/water-surface.js`. The Aqua Splash cover, folder and photographic inserts were generated for this project.

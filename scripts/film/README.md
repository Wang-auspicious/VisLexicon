# Taste Mode

The site opens on the product overview at `/`. The identity in the navigation bar returns there. `/sites?view=curation` opens the curated sites directly. The homepage keeps native scrolling and applies a short delay to the artwork only. The animation is disabled when the visitor prefers reduced motion.

## Homepage checks

Open the desktop and mobile versions in both languages. Check the following actions after changing the viewport.

- Select a print and copy its prompt. The link on the front print must open the same image entry. Verify the other five prints and keyboard navigation.
- Spin the globe, change the number of dots and tilt, then compare the visible values with the copied JSX. A WebGL sandbox keeps the demo separate from site code.
- Switch between the original material and a finished website, a slide, a transit chart or an edited photograph. The final section should have the selected task ready to copy.
- Follow the curation link and return via the brand. Refresh both addresses. The overview ends after four sections.

The small public build uses its own six sample records. Its artwork and recorded examples are independent from the full library.

## Film production

The 115-second film runs on a separate timeline. It is not loaded into the homepage. Local production needs Chrome, FFmpeg including ffprobe, Node with project dependencies, and Python with NumPy and SciPy.

Run the development server in a separate terminal. For a server on port 5173, run the following commands from the application root.

```
python scripts/film/score.py
node scripts/film/capture-detail.mjs http://127.0.0.1:5173/
node scripts/film/render.mjs --proof
node scripts/film/render.mjs
node scripts/film/check.mjs .local/film/editions/Taste-Mode.mp4 .local/film/editions/Taste-Mode-web.mp4
```

The commands render the 48 kHz score, record the isolated component stage, draw proof frames, then export two 1920 × 1080 files at 60 fps. The check verifies the presentation order and the encoded runtime. The frame count is 6,900 per film.

- `TASTE_FILM_OUTPUT` redirects the export folder.
- `TASTE_FILM_PRINTS` selects a local JSON array of six image files. Each entry has a `file` field and optionally four short lines in `heading` for the title and detail. The default is the bundled artwork.
- `TASTE_FILM_SITE` selects a local recording folder. Sequential JPEGs in each group are named `0-0.jpg`, `1-0.jpg`, `1-1.jpg` and so on through group 17. Supply `19-0.jpg` for the final hero comparison. Without that folder the renderer draws the built-in page study.

## Globe preview

The bundled example runs inside an isolated iframe. The following optional rebuild compiles the TSX in `globe.json`, checks the displayed control types against its props and embeds the dependency notices. The component uses the per-frame callback from cobe 0.6.3. Keep that version pinned for interactive rotation.

```
npm install --prefix .local/film/globe --no-audit --no-fund --ignore-scripts --legacy-peer-deps cobe@0.6.3 @react-spring/web@9.7.5 esbuild@0.25.12 react@19.2.3 react-dom@19.2.3 typescript@5.9.3
node scripts/film/build-globe.mjs
```

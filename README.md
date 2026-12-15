# SVG Transformation

A Svelte 5 app for creating animated transitions between SVG images. You can upload any two SVG files.

The app shows thumbnails of both source images, lets you enlarge them, and displays the generated animation beside the upload controls. It matches shapes by fill and position, morphs their paths, and downloads the result as a standalone animated SVG.

## Run locally

```sh
npm install
npm run api
```

In a second terminal, start the frontend:

```sh
npm run dev
```

Open the local URL printed by Vite. To create a production build, run:

```sh
npm run build
```

The **Create WebM** button sends the generated animated SVG to `POST /api/videos`.
The API accepts JSON with `svg` and optional `fps` (1–120, default `60`) and
`resolution` (`WIDTHxHEIGHT`, default `1080x1920`) fields, and returns a WebM file.
The development server proxies `/api` requests to the Node API on port `3001`.

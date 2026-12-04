# Cosmetics Parser — landing page

A self-contained static landing page for the Cosmetics Parser live demo. No build step, no dependencies, no framework.

It stays online on GitHub Pages independently of the app server. The page checks the API `/health` endpoint and shows whether the demo is reachable. The demo button is a normal link, disabled while the demo is offline.

## Files

```
index.html
styles.css
config.js
app.js
assets/
  cinzel-600.woff2
  CINZEL-LICENSE.txt
  logo.webp
  og-image.jpg
  product-details.webp
.nojekyll
```

The Cinzel font is licensed under the SIL Open Font License 1.1; the license is included in `assets/`.

## Local preview

```bash
cd landing
python3 -m http.server 8080
```

Open `http://localhost:8080`.

On localhost, `app.js` automatically points at:

- app: `http://localhost:5173/`
- health: `http://localhost:3001/health`

The health endpoint is public and allows any origin, so no extra CORS configuration is needed.

## Configure

Edit `config.js` (it is loaded before `app.js`):

```js
window.LANDING_CONFIG = {
  appUrl: "https://your-app.example.com/",
  healthUrl: "https://your-app.example.com/health",
  timeoutMs: 3000,
};
```

On localhost, `app.js` overrides these with `http://localhost:5173/` and `http://localhost:3001/health`.

Also update the Open Graph image URL (`og:image`) in `index.html` to an absolute URL after the Pages address is known.

### Health endpoint

The page expects a public `GET /health` on the app origin. It exposes no data, just the status, and should be readable from the GitHub Pages origin (the API implementation uses permissive CORS for this route only; the rest of the API stays restricted to `FE_ORIGIN`).

If the route is missing or the app is unreachable, the page shows the offline state and disables the demo button.

The health endpoint returns:

- `200 {"status":"ok"}` when the API and Postgres respond
- `503 {"status":"unavailable"}` when the database is unreachable
- `Cache-Control: no-store`, no authentication

The health URL must be publicly reachable over **HTTPS**. GitHub Pages is HTTPS-only, so a plain `http://<server-ip>:3001/health` URL will be blocked by the browser as mixed content. Use the app domain behind the reverse proxy (for example `https://app.example.com/health`) or add a `/health` route to that proxy.

## Deploy as its own repo

This folder is designed to be the root of a separate static repository:

1. Create a new public repository, for example `cosmetics-parser-demo`.
2. Copy the **contents** of this folder to the repository root.
3. Commit and push.
4. Repository Settings → Pages → Deploy from a branch → `main` / `(root)`.
5. The URL will be `https://maklevia.github.io/cosmetics-parser-demo/`.
6. Update `config.js` and the `og:image` meta tag with the real URLs.

Alternatively, keep the folder in this monorepo and deploy it with a GitHub Actions Pages workflow.

## Testing the offline state

Stop the API (or point `healthUrl` at a closed port) and reload. After the 3-second timeout the status turns amber, the explanation appears above the button, and the demo link becomes disabled. The check runs again when the tab becomes visible, or when **Check again** is clicked.

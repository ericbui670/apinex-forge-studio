# Forge — APInex Coding Studio

A static coding workspace for GitHub Pages. Enter your APInex key, load the model list, select a model, and describe a browser project. Review, copy, preview, or download generated files as a ZIP.

## Publish

1. Create a GitHub repository and upload the contents of this folder to its root.
2. Open **Settings → Pages**, choose **Deploy from a branch**, then select **main** and **/ (root)**.
3. Open the Pages URL shown by GitHub after deployment.

## Security and API access

The app sends the key directly from the browser to `https://api.apinex.bond/v1` over HTTPS. It keeps the key in memory for the current tab only. Never commit a key. Use a restricted key and spending limit if available. Anyone with access to the page can enter their own key. Generated previews run in a sandboxed iframe.

This direct browser approach requires APInex to allow cross-origin requests from GitHub Pages. If the API blocks CORS, use a separately hosted authenticated backend proxy. GitHub Pages cannot run a server or safely store a shared key.

The model picker uses the authenticated `GET /models` response. Listing a model does not guarantee inference permission or free usage. Generation uses `POST /chat/completions` and may incur charges. Preview supports index.html with linked local CSS and JavaScript. Other files can be downloaded in the ZIP.

## Local use

Open index.html in a browser, or serve the folder using a local static server. No build step is required.

# Sticker Cartel
A lightweight photo-to-sticker studio for group-chat reactions. Upload a photo, pick a caption or type your own, and export a transparent 512 × 512 PNG or a WebP under 100 KB when supported. Two-photo mode makes split-caption memes. Save up to 24 stickers to the tab’s pack and export them as a ZIP of PNGs.

## Run it
Requires Node 22 or later. No runtime dependencies.
```sh
npm start
npm test
```
Open http://127.0.0.1:4173. For a static-only host, deploy `dist/` without a build; the editor remains usable and Gemini reports unavailable. This app does not directly install stickers into WhatsApp. Use WhatsApp’s sticker creation flow with the PNG, or a compatible importer for individual WebPs. A ZIP is not a WhatsApp installer.

## Gemini scenes
Copy `.env.example` to `.env` locally, or set the variables in Vercel (never commit them). Set `GEMINI_API_KEY` to an owner-supplied key with access to the [Gemini image model](https://ai.google.dev/gemini-api/docs/image-generation). Set `STICKER_ACCESS_CODE` to a strong random secret of at least 24 characters. Use an owner-controlled project and check pricing before activation. The site owner gives the access code only to trusted testers. Vercel serves the static editor and the Node API from one origin. `GEMINI_IMAGE_MODEL` optionally overrides the default with an Interactions-compatible image model.

The browser sends only consented, downscaled JPEG copies and the prompt to the same-origin endpoint; the endpoint forwards them to Google Gemini using a server-only key. Requests use `store: false` for Gemini interaction state; this is not a promise about provider service logs or terms. No account, app database, photo log, public gallery or automatic upload. The pack is tab-local and resets on reload. Do not upload images without permission. Edge removal assumes a reasonably uniform background; round and photo crops are fallbacks. AI may change likeness or leave imperfect edges. Review generated results.

The AI endpoint is intentionally not open to anonymous traffic. Before a broad rollout replace shared-code access with user accounts, durable per-user quotas, abuse controls and budget monitoring. The built-in four-per-minute backstop is per warm instance, not a billing guarantee. Billing, public sign-up, and cloud pack sync are not included.

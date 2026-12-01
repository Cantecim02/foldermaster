# Editio product website

The website builds to static HTML, CSS and JavaScript without installing dependencies. Turkish uses the existing public URLs. English pages render their own content and metadata at `/en/`, `/en/privacy/`, `/en/terms/` and `/en/support/`. The build generates the sitemap and reciprocal language alternatives.

## Local preview

```bash
node website/scripts/build.mjs
python3 website/scripts/preview.py
```

Open [Türkçe](http://127.0.0.1:4173/) or [English](http://127.0.0.1:4173/en/). The preview binds to loopback and returns localized 404 pages with HTTP 404. The support form can be opened and validated locally. Submissions are disabled outside the canonical site hosts.

The deployable static output is in `website/dist/`. The editable copy lives in `website/assets/js/translations.js`. The browser receives pre-rendered copy and a small set of localized support messages.

## Publication settings

The default build shows “App Store’da Yakında” and describes the planned plans. Set `APP_STORE_URL` to the verified public App Store listing after it opens. Set `MONETIZATION_LIVE=true` when Pro is available to public users. This setting requires the public listing URL. The Türkiye prices are independent of the user’s language selection.

The read-aloud section defaults to its preparation message. Set `SPEECH_VERIFIED=true` only after the release candidate confirms language selection, speed controls, and resuming playback. It does not change the App Store availability message.

`Caddyfile.example` is a reference for the two **website** domains. Before a separately approved release, compare it to the actual host configuration. In particular, remove any homepage fallback for unknown paths so they return HTTP 404. Verify the apex redirect, localized paths, security headers and support delivery. Confirm that the privacy text, dates, app consent versions and App Store privacy answers match the release. Confirm the live data and support retention settings before making specific time commitments.

The support form posts multipart data to `https://api.editioapp.com/support/requests` from the public site. The backend needs the canonical website in its origin allowlist and its SMTP settings configured privately. Never put SMTP credentials in the static site.

The site describes the monthly Pro allowance separately from upload sizes. Before publishing a fixed cloud upload limit, verify the supported multipart body size through the production edge and origin. Apply the same per-operation and account limits to the app and the API.

## Release screenshots

The gallery uses real iPhone 17 Pro simulator captures of the Editio 1.0 candidate with the Pro labels enabled. The Turkish and English Convert captures show free document scanning and the separate Pro PDF action. Each language has three WebP files at 640 × 1391 covering conversion, archives and settings. Capture the signed release candidate separately for App Store submission. Use sample documents, hide personal information and keep system UI and text unaltered.

| Capture | Show |
|---|---|
| Convert | The source format and actual result, including the currently available TIFF tool and Pro label |
| PDF editor | A sample document with drawing, highlight and a visual signature |
| Pro | Both plans, the Apple-provided local price and the restore action |
| File Basket | A genuine game screen with an eligible credit or progress |
| Read aloud | The selected document language, current speed and separate playback controls |

Use the default App Store iPhone capture size for the listing, and prepare appropriately sized derivatives for the web gallery. If a gallery image changes, update its entry, language-specific alternative text and the old-build caption in the templates and translation copy.

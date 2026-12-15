# Typography 003 — Font-ready study

This is a review-only iteration of the typography lab, not the production site.

## Run
Serve this entire directory with a local static HTTP server. Open index.html. Do not copy index.html alone; all three locally referenced font assets are required.

The three exact upstream WOFF2 files are pinned as review assets with their unmodified upstream licenses:
- bricolage-variable.woff2: https://github.com/ateliertriay/bricolage/blob/84745e5b96261ae5f8c6c856e262fe78d1d6efdd/fonts/webfonts/BricolageGrotesque%5Bopsz,wdth,wght%5D.woff2 (Git blob 5cfb00e01fa459dd188c694de27028830acc9ce7; license Bricolage-OFL.txt)
- instrument-serif-italic.woff2: https://github.com/Instrument/instrument-serif/blob/65c0ef225f386a3c7e87570a4aa9cc0262c2fd81/fonts/webfonts/InstrumentSerif-Italic.woff2 (Git blob e1f3123a86f0196825de76d34f32fc02b6bb6b12; license Instrument-Serif-OFL.txt)
- plex-mono-regular.woff2: https://github.com/IBM/plex/blob/ba3013d72a8419a22c758cc51c44e04ac7ea565b/packages/plex-mono/fonts/complete/woff2/IBMPlexMono-Regular.woff2 (Git blob 8bdb4c4b3f8fae88cc2e3c9c744952dccf89b15a; license IBM-Plex-OFL.txt)

The lab declares the brand font faces locally, preloads them, prevents synthetic weights/styles, and waits for the actual FontFaceSet load results before showing specimens or starting the narrative. It uses a neutral system-ui loading/error message only, not a substitute typeface for design review. On failure/timeout it pauses the visual preview and offers retry. No remote font CDN, Arial, Helvetica or Georgia declarations remain. No font files are bundled separately for distribution outside this project's web assets.

## Scope and release gate
For the real site, preload only the required above-the-fold faces, use self-hosted versioned fonts and appropriate language coverage, keep semantic content and emergency readable access available, and gate typography-dependent animation on successful font load. Do not indefinitely hide substantive public content or change machine-readable objects. If the brand font fails, report it; do not approve a fallback screenshot. Verify actual browser-loaded faces, axes and glyphs, cold/warm cache, throttled requests, failure/recovery, layout stability, reduced motion, desktop/mobile and relevant language coverage. Optional display fonts should load only where required in production; all three are critical for this particular comparison study.

Verified in this commit: official source paths, version pins, OFL text, byte identity via Git blob SHA, explicit local preload/face declarations and removal of old fallback/CDN declarations. Browser-rendered verification, cold-load performance, actual axes and final visual evaluation are pending. No deployment, approval of final font system or changes to production.

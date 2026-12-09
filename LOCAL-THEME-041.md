# 041 — Location-free automatic theme

Founder request 2026-12-09: do not request location access; select the theme from device-local time. This is a preview-only change queued for the next approved production release. Production remains 040.

- Auto (default): local clock 06:00 inclusive to 18:00 exclusive is Light; other hours Dark. Fixed hours chosen as a simple day/night convention, not astronomical sunrise/sunset. Device timezone changes are reflected by the local clock.
- Explicit Light/Dark override is persisted as before. Initial theme uses the same local-clock rule to avoid first-paint mismatch. Auto refreshes every 30 seconds, and when the app returns to foreground or receives focus.
- Removed city coordinate estimates, location permission probes, geolocation requests, and astronomical computations from both active editions. No location-based data or permission prompt is needed for theme selection. Umami's existing coarse geographic analytics are unchanged, and do not require browser geolocation.
- Preserve PWA, namecard viewer, menus, analytics, and both approved PNGs. Bump offline shell cache. Test time boundaries, differing device timezones, opt-out of geolocation by instrumented access traps, manual override persistence, foreground refresh, browser/WebKit regression.

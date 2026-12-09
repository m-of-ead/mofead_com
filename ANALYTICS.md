# MOFEAD website analytics — 039

Umami Cloud official tracker. Public website ID 57854d9d-2b17-4b46-b437-3cbbe1763953 is not a secret/API credential. Only https://mofead.com loads the external tracker; preview and localhost do not. Homepage/About and /networking/ share the ID and generated source. Archived research pages are unchanged. Existing Cloudflare Web Analytics is unchanged.

Automatic pageviews, referrers, device/geography and UTM attribution use Umami defaults. Custom events have bounded properties:
- about_view / networking_view: entry into corresponding view, not each QR switch.
- social_qr_view: QR shown, not confirmed scan/connection.
- social_link_open / social_link_copy: click intent, not confirmed navigation/copy.
- namecard_download: horizontal/vertical PNG click, not confirmed file saved.
- project_link_click: simplygood / maketap.
- pwa_launch: detected standalone/fullscreen launch, not install count.
- engagement_time: incremental visible seconds by section; flush on section change, visibility hidden, pagehide and 60-second intervals. Sum seconds rather than counting events. Visibility is not proof of attention; abrupt close, blockers and offline launches may be missed. No persistent retry buffer.

Privacy: no identify calls, session replay or error payloads; respect GPC/DNT. Strip arbitrary URL query values, retain conventional sanitized UTM fields, restrict hashes and reduce referrer to origin. No contact data, QR content, typed text or precise location in custom events. Umami still processes standard session/device/referrer/network information; review applicable privacy notice/consent requirements. Keep website functional when tracker unavailable. QA mocks tracker; synthetic events must not enter real account. Production verification distinguishes script loading from actual collector/dashboard receipt. Release only after Founder authorization.

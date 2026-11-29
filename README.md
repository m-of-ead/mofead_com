# Thoughtfield HTTPS preview snapshot

Dedicated public review branch. No production domain, credentials, analytics, model APIs, original brand logo or private repository content. Derived from the actual compatibility-corrected standalone HTML reviewed with the founder. The same exact WOFF2, JSON and Markdown blobs are reused. CSS, JS, fallback SVG and fonts are now separate same-origin resources. No runtime external dependency. Real browser font verification still gates live motion, not baseline content. Static design and source links remain usable without JS. 

## Serve
`python -m http.server 8000 --directory docs`

## GitHub Pages (not enabled yet)
Repo Settings → Pages → Deploy from a branch → preview/thoughtfield → /docs → Save. Public preview, not a private endpoint; do not add unpublished information. No custom domain. Enable Enforce HTTPS if available. Expected project URL after publication: https://m-of-ead.github.io/mofead_com/ (verify actual deployment before sharing as live). The noindex HTML and robots.txt request exclusion, not access control. To remove preview, unpublish Pages; keep main unchanged.

## QA
The branch's read-only Actions workflow tests genuine HTTP requests and three browser engines, including mobile WebKit emulation. No publishing steps or secrets. Real iPhone Safari/Android Chrome and actual HTTPS network behavior still require testing after Pages is enabled.

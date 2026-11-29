# Exploration 001 — comparative design and architecture study

2026-11-29 | Issue #1 | Candidate, not production

## Research and concrete implications
Primary sources retrieved 2026-11-29. Focused initial pass, not a comprehensive survey of 2026 design trends.
- [Ink & Switch — Patchwork](https://www.inkandswitch.com/project/patchwork/) (2024–2026): make creative alternatives and progression visible. Apply version and decision history to experiments, not an invented live changelog.
- [Malleable Software](https://www.inkandswitch.com/essay/malleable-software/) (June 2025): preserve user agency and adaptability. Two views of the same content are a first test.
- [Are.na — About](https://www.are.na/about) and [Connections](https://help.are.na/docs/getting-started/connections): content can belong to multiple contexts. Prototype linked questions and experiments; don't mistake hand-authored relations for AI retrieval.
- [Linear — UI refresh](https://linear.app/changelog/2026-03-12-ui-refresh) (March 12, 2026): clear hierarchy and consistent navigation matter more than decorative novelty. Use distinct typography and simple controls.
- [MDN View Transition API](https://developer.mozilla.org/en-US/docs/Web/API/ViewTransition) and [reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion): transitions should clarify continuity and honor preferences. Prototype uses minimal CSS transitions and user-driven form slider.

## Comparative prototypes
Open index.html directly in a browser. Toggle the two directions at the top.
- Journal: open editorial composition, original parametric field, featured article and category filters. Better for first visits and sharing ideas; risk of resembling a conventional editorial site.
- Atlas: dark interactive network, selected node, linked reading panel and keyword index. Distinctive discovery; risk of cognitive and navigation overhead, especially on mobile and as node count increases.
- Same five explicitly labeled sample entries. No model requests, live status, accounts, external libraries or unapproved logo assets. Text wordmark is temporary; form study is not a revised logo. Green accent is provisional.
Recommendation for discussion: Journal as discoverable default, Atlas as optional exploration over shared content. No mandatory graph. Next iteration: canonical article routes, tighter mobile graph-to-panel flow, distinctive generative design system and actual logo evaluation with approved asset rules.

## Architecture candidate
- [Astro Content Collections](https://docs.astro.build/en/guides/content-collections/) (retrieved 2026-11-29): typed build-time collections for structured content; live collections only when justified.
- [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/) (updated Nov 28, 2026): versioned assets, asset-first routing, optional Worker API.
- [Cloudflare billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) (updated Nov 12, 2026): matching static-asset requests are free/unlimited; Worker invocation is metered under its plan. AI/dynamic services have separate costs.
Proposal: Astro static-first, content collections with ID, type, title, summary, body, dates, tags, links, evidence and publication status. Generate canonical article routes at build time; hydrate only interaction modules. Keep source in Git; use typed relations initially, then evaluate citation-grounded AI retrieval. Workers Static Assets hosting; scoped APIs only when justified.
Alternatives: dependency-free HTML is portable but difficult to scale manually; React/Vite SPA suits complex tools but a fully client-rendered editorial site needs additional work for static discoverability; full SSR adds runtime complexity without current need. Final stack awaits joint review. No cloud resource, database, deployment or cost incurred by this work.

## Validation
Local Chromium via Python Playwright, exact HTML injected with page.set_content after file:// navigation returned ERR_BLOCKED_BY_ADMINISTRATOR. 1440×1000 and 390×844 viewports with reduced-motion emulation. Both passed title/content rendering, 5 entries, 46 SVG paths, Experiment filter -> 2 entries, opening/closing article, Atlas toggle, 5 nodes, selecting Interface -> correct panel, matching and empty search, Escape dismiss, no horizontal overflow and no pageerror events. Desktop/mobile screenshots produced locally. Prototype blob d25ab11b49bf99acc6f945c7049c3353d1862ce1 verified to match local tested file. No hosted URL, full accessibility audit, real-device Safari/Firefox tests, measured network performance or independent sign-off. Atlas mobile still requires scrolling between map and content; dialog and search are prototypes. No user studies.
Skills read: frontend-app-builder (composition, typography and responsive principles; direct code-native concepts rather than generated mockups, not full fidelity workflow); frontend-testing-debugging (rendered interactions and viewport screenshots); Cloudflare static-assets guidance (asset-first architecture). Same assistant created/reviewed, no independent review claim.

## Next decision
Review both prototypes, select direction/hybrid, approve original asset use and license scope. Establish accessible article routes, improve mobile and keyboard flows, independent review, build checks and isolated preview after authorization. No production publish, credentials, private core dependency or resource expenditure.

# Editorial framework 017 — public review

This is an additive editorial projection over the existing Knowledge Core 010. The current edition references already-public inquiry IDs and an existing source-backed claim. It does not import private editorial drafts, represent a new research result, or replace existing experiences.

Edit `knowledge/editorial/edition.json` only after review. Run `node knowledge/build.mjs --check` and `node knowledge/build-editorial.mjs`. For a substantive edition change, increment the three-digit revision and set the actual date; never overwrite an archived edition. The generated HTML, Markdown, and JSON share the same inputs. New inquiry objects must be approved and added through the existing knowledge build first. Existing canonical object versions are unchanged. The editorial projection is not a second authority for research claims.

Preview route: /explore/. Static no-JS readable experience, existing local fonts, responsive layout, no runtime external calls. Links return to original inquiry and evidence. No scheduling, personal data or automatic publishing. New article drafts and experimental results must pass review before inclusion. Test `python3 qa/editorial-framework.py` and `qa/editorial-browser.py` with Playwright. No production change.

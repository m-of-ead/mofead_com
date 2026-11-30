# Interface semantics — M of EAD Narrative 002
This document describes interactive controls, not additional knowledge claims. The unchanged inquiry source remains [Markdown](object.md) and [JSON](object.json).

| Control | HTML ID | Next action when paused | Next action when playing | Scope |
|---|---|---|---|---|
| Motion playback | pause | Play motion | Pause motion | Background and entrance animation |
| Story playback | auto | Play story | Pause story | Optional timed chapter progression |

Both are native buttons with accessible names, title, visually hidden labels, data-control, data-state and data-action. A triangle means play and two bars mean pause. The visible symbol and accessible next action change together. Space/Enter activates a focused button. The action label changes, so aria-pressed is not used (W3C APG button pattern). Story playback respects reduced-motion preferences. Pausing motion stops automatic story progression; manually navigating stops autoplay. Controls are unavailable in the no-script fallback. Manual chapter buttons and vertical touch navigation remain available in the live experience. Source opens the stable readable inquiry; the original knowledge object's content is not changed by playback.

W3C guidance: https://www.w3.org/WAI/ARIA/apg/patterns/button/

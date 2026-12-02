# A checklist that adapts.

One familiar list, eight possible trips.

Compare a saved packing list with a context-sensitive version. Change the weather, plan or outlet standard and inspect why each item is suggested. A small working example of software that adapts to its user.

experiment · 2026-12-02 · v001 · Runnable design experiment · synthetic scenarios

## Question

Can context-sensitive suggestions help a reusable tool respond to changing needs without taking control away from its owner?

## The same list is not always the right list (interpretation)

A personal tool can keep useful context from a previous task and still ask what has changed. This example uses a fictional previous trip: an adapter was forgotten, several items were unused, and some were essential. A saved list is a valuable starting point, not a permanent instruction.

The experiment is a concrete follow-up to Software for one. It explores how an agent might build a small tool around a specific recurring need. The runtime itself uses explicit deterministic rules, not a model API.

## Method: one fixture, eight contexts (method)

Both versions see the same seven fictional items. The fixed list contains what was packed previously. The adaptive list uses three binary inputs: indoor or outdoor activities, dry or rainy conditions, and whether a different socket standard requires an adapter. Together these produce eight contexts.

Passport and charger are always required in this fictional fixture. A water bottle is required for the outdoor plan; a rain jacket for a rainy outdoor plan; an umbrella for a rainy indoor plan; and an adapter for a different outlet standard. Spare shoes are optional. These are deliberately simple test rules, not general travel advice.

## Keep the human in control (implementation)

The adaptive list shows the reason for each recommendation. A person can restore or exclude a nonessential item, and reset all choices. A choice overriding a requirement is visible in the coverage count. Essentials remain in the list. Nothing is deleted from the original fixture.

The coverage metric counts how many requirements in this synthetic scenario are included. Items outside the rule-defined requirements are not necessarily useless. The experiment measures rule behavior, not the quality of a real person's trip.

## What to try next (open-question)

Try every context, restore an optional item, or exclude a required nonessential item. Ask whether the reasons are clear enough to support a decision. The next step is to test the usefulness of this approach with real consenting participants and broaden the model only if their needs warrant it.

## Synthetic fixture and parameters

- Plan: Indoor / city / Outdoor; default Indoor / city
- Weather: Dry / Rain; default Dry
- Outlet standard: Same / Different; default Different

- Passport: Essential; previously packed: true; rule: always. Kept in every scenario.
- Charger: Used; previously packed: true; rule: always. Kept in every scenario.
- Water bottle: Used; previously packed: true; rule: outdoor. Required by the outdoor scenario.
- Rain jacket: Unused; previously packed: true; rule: outdoor-rain. Required for rain on the outdoor plan.
- Umbrella: Unused; previously packed: true; rule: indoor-rain. Required for rain on the indoor plan.
- Spare shoes: Unused; previously packed: true; rule: optional. Optional in this simplified fixture.
- Travel adapter: Forgotten; previously packed: false; rule: different-outlet. Required when the outlet standard differs.

[Rule source](https://m-of-ead.github.io/mofead_com/explore/assets/repeat-trip.mjs)

## Limits & scope

All items, prior-use history and requirements are synthetic; no actual traveler or market demand is represented. The rules define the test outcome, so improved coverage is not independent evidence of real-world usefulness.

This is not live AI inference, a travel recommendation engine or a controlled human study. No data is transmitted to a model or saved beyond this page session.



[Record JSON](https://m-of-ead.github.io/mofead_com/explore/library/repeat-trip/record.json) · [Versioned JSON](https://m-of-ead.github.io/mofead_com/explore/library/repeat-trip/versions/001/record.json) · [Explore](https://m-of-ead.github.io/mofead_com/explore/library/repeat-trip/)

# One rule, many forms.

A parametric sculpture study

Change the number, twist and spacing of stacked three-dimensional plates. One geometric grammar produces a family of related forms, with an independent camera and optional motion.

experiment · 2026-12-01 · v001 · Runnable design experiment · procedural

## Question

How much visual variation can a single parametric system produce while retaining an identifiable structure?

## The experiment (method)

Each layer is an extruded, rounded-square polygon defined in XYZ coordinates. A layer has a height, rotation and color. The renderer rotates the camera around the vertical axis, projects visible faces orthographically and sorts them by depth.

Change layer count, twist per layer and spacing to vary the sculpture itself. Change the viewing angle to inspect the same geometry from another direction. These are different operations: the first edits the object; the second edits the view.

## Try three directions (method)

Stack: use a small twist and compact spacing to emphasize continuity. Spiral: increase twist and separate the layers to reveal a helical rhythm. Fan: use fewer, more widely spaced layers to make each silhouette distinct.

The parameters are available as JSON. An agent can reuse the same geometry model or implement another representation rather than reverse-engineering a screenshot.

## What this demonstrates (implementation)

The sculpture is generated from the current parameter values, not a collection of pre-rendered images. The geometry and its rendering are deterministic; changing the camera does not alter the underlying vertex positions. Optional animation changes only the viewing angle.

## Next question (open-question)

How can a visual system accept a wider range of constraints while remaining coherent, accessible and expressive? The next experiment could expose composition rules as well as shape parameters.

## Parameters

- Layers: 5–18; default 12
- Twist per layer: -22–22; default 14°
- Layer spacing: 8–22; default 14
- View angle: 0–360; default 42°

[Geometry source](https://m-of-ead.github.io/mofead_com/explore/assets/form-grammar.mjs)

## Limits & scope

This is an original procedural visual study, not live model inference or a human-subject experiment. It does not demonstrate that any particular form is aesthetically better.

The orthographic vector renderer approximates face ordering. It is not a physically based or GPU depth-buffered renderer.



[Record JSON](https://m-of-ead.github.io/mofead_com/explore/library/form-grammar/record.json) · [Versioned JSON](https://m-of-ead.github.io/mofead_com/explore/library/form-grammar/versions/001/record.json) · [Explore](https://m-of-ead.github.io/mofead_com/explore/library/form-grammar/)

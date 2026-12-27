# charts

React charts from one plain JSON spec, for dashboards and generative UI.

Target architecture: marks, grid and lines are painted on a `<canvas>`, so large series stay fast. Text, highlights and tooltips are HTML and SVG overlays on top of it, made by the framework-free core in `src/view`; React is a thin wrapper. The current code does this; new drawing code should too.

## Rules

- Reuse code wherever possible.
- Keep docs and comments concise. Reference existing sources instead of repeating them, to avoid drift.
- Don't write a comment if the code can do without it.
- Code must be highly readable, extensible and maintainable.
- Update the docs to match after every change.

## Documentations

- [README.md](README.md)
- [website/README.md](website/README.md)

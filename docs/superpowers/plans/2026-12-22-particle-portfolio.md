# Particle Portfolio Implementation Plan

**Goal:** build the site in the spec. **Execution:** inline, one session.
**Spec:** docs/superpowers/specs/2026-12-22-particle-portfolio-design.md
**Stack:** Vite, React, three, GSAP (ScrollTrigger), Archivo variable, Vitest.

## Review focus
- No WebGL: the name and all content are visible.
- Reduced motion: nothing moves on its own.
- Narrow phone: no horizontal scroll, shape does not cover text.
- Dialog: Escape closes it and focus returns to its button.
- Resize and rotation: name refits, scroll stages are measured again.

## Tasks
- [x] 1. Replace CRA with Vite (`outDir: build`, Node 22 on Netlify); delete the old template.
- [x] 2. `src/content.js`: all copy. Test: every project has a shape, summary and bullets; no PyPI link.
- [x] 3. `src/field/shapes.js`: `shapes[name](count) -> Float32Array(count*4)` as x,y,z,accent. Test: length, finite, bounds.
- [x] 4. `src/field/stages.js`: `stageAt(center, ranges) -> number`. Test: holds inside a range, interpolates between, clamps.
- [x] 5. `src/field/Field.js`: WebGL renderer, `setStage`, `setFocus`, `resize`, `dispose`.
- [x] 6. React sections, project dialog, styles. Test: content renders without WebGL; dialog opens and closes.
- [x] 7. Browser check: desktop, phone, reduced motion, no WebGL, keyboard.

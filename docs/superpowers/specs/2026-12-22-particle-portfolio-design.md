# Particle portfolio: design

**Why:** Udit wants a portfolio with After Effects-grade motion that gets him hired. Audience: recruiters and hiring managers.

**Goals:** one particle system tells the whole story by morphing; experience and resume come early; every fact comes from the resume or the old site.
**Non-goals:** blog, CMS, light/dark toggle, paid AI-generated video.
**Must not:** invent stats or testimonials, show self-rated skill percentages, use the black-and-neon AI look, link to a package Udit does not own (`pypi.org/project/ai-gateway` belongs to another author).

**Approaches:** (1) restyle the old template: cheap, still a template. (2) pre-rendered video: heavy and not interactive. (3) *Chosen:* live WebGL particles driven by scroll, with real HTML text on top.

**Page:** name in particles (reacts to cursor) > experience > projects (caffeine molecule, event seating, sound wave, HNSW memory layers, data table) > Ai_Gateway (request routed to seven providers) > skills, education, certifications > contact, where particles settle into a floor. A project's "details" button opens a side sheet while its shape stays visible.

**Added after the updated resume:** Mori AI (glucose curve) and GraphRAG Scholar (knowledge graph) join the projects, Ai_Gateway becomes one of them, a live PromptShield demo runs in the browser, and the remaining GitHub projects are listed with links. LoopMind's latency claim is left out because its README says the targets are not measurements.

**Look:** ultramarine `#1a12a0`, deep `#110a73`, ice `#e9f1ff`, marigold `#ffb224`, periwinkle `#b3bdff`. One family, Archivo variable; headings stretch along its width axis as they scroll in.

**Constraints:** React, Netlify, publish folder `build`; Vite replaces Create React App. Smooth on phones. Reduced motion: no drift, cursor push or scrubbed type; shapes snap with a fade. Without WebGL the page stays complete.

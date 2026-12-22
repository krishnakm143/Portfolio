# House tour portfolio: design

**Why:** Udit asked for a portfolio you enter like a house: scroll, zoom into the front door, the door opens,
and the scroll becomes a tour of the interior. It also had to show the projects built in December 2026.

**Look:** the existing identity, kept: ultramarine night sky, ice-white house, one marigold front door,
marigold lamp light inside. Archivo, with headings stretching along its width axis.

**Route:** garden (name, role, resume) > front door (opens, white-out cut) > hallway (one framed print per job)
> lab (a screen per project: three client and product projects, three new open-source projects, Ask Udit,
CareLoop, TrialMatch on the desk) > PromptShield floating over the desk with the live demo > library (all other
repos, skills, education) > terrace (contact).

**How:** one fixed three.js canvas; scroll position picks a fractional stop; the camera follows a spline
through waypoints between stops; Lenis smooths the scroll on GSAP's ticker. HTML cards are real text, sticky
in tall sections, so the page reads and tabs in order with or without the 3D.

**Constraints:** no paid or licensed 3D assets; three.js loads after first paint; pixel ratio capped on phones;
reduced motion jumps between stops; no WebGL gives a plain page; Ai_Gateway is not featured.

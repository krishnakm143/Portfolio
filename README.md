# Udit Mishra's portfolio

The site is a house you walk through. Scrolling takes the camera up the garden path, through the front door,
down a hallway of past jobs, into a lab where each project has its own screen, past a live
[PromptShield](https://github.com/krishnakm143/promptshield) demo, through the library and out onto the terrace.

Built with React, Vite, three.js, GSAP ScrollTrigger and Lenis. Hosted on Netlify.
The house is built in code from boxes and planes, so it uses no 3D model files and needs no asset credits.
The typeface is Archivo (SIL Open Font License), served by Fontsource.

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # writes build/
```

## Change things

| To change | Edit |
|---|---|
| Any text, job, project, repo or link | `src/content.js` |
| The resume | replace `public/Udit_Mishra_Resume.pdf` |
| Colours, type, layout | `src/styles.css` |
| The house and rooms | `src/house/build.js` |
| Screen drawings and printed labels | `src/house/labels.js` |
| Where the camera stands at each stop | `src/tour/path.js` |

The page decides the tour: every element with `data-stop` is a stop, in page order, and `STOPS` in
`src/tour/path.js` says where the camera stands there. The camera holds a stop while its section fills the
screen and walks to the next one in between.

To add a project, add an entry to `projects` in `src/content.js` with a `glyph` from `src/house/labels.js`,
then give it a screen in `SPOTS.screens` in `src/tour/path.js`.

With reduced motion the camera jumps between stops instead of walking, and nothing drifts.
Without WebGL the page is an ordinary stacked page with the same content.

## Update the live demo

`src/shield/` is a JavaScript port of PromptShield. Its rules and trained weights come from the Python project:

```bash
pip install -e ../promptshield
python scripts/export_promptshield.py ../promptshield
npm test         # checks 144 messages against the Python results
```

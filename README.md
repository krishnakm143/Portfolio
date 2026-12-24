# Udit Mishra's portfolio

A 3D robot presents the work: it acts out each project as you scroll, and the whole page changes colour with it.
The page also runs a live demo of [PromptShield](https://github.com/krishnakm143/promptshield) in the browser, with no server, and the robot reacts to each verdict.

Built with React, Vite, three.js and GSAP. `.github/workflows/deploy.yml` tests it, builds it and puts it on GitHub Pages at <https://krishnakm143.github.io/Portfolio/>.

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
| What the robot does, and each section's colour | `src/robot/acts.js` |
| The things it holds | `src/robot/props.js` |

To add a project, add an entry to `projects` in `src/content.js` and give it an `act` from `src/robot/acts.js`.

## Update the live demo

`src/shield/` is a JavaScript port of PromptShield. Its rules and trained weights come from the Python project:

```bash
pip install -e ../promptshield
python scripts/export_promptshield.py ../promptshield
npm test         # checks 144 messages against the Python results
```

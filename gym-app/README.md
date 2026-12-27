# Next Rep

A phone-first gym app for members. It plans the workout, raises the weight when all reps are done, tracks food and body weight, and compares weekly progress photos with the help of AI. A moving 3D figure shows how to get set, each part of the movement and the most common mistake for each of the 72 exercises. During a workout it counts the reps, and it times holds and breaks. Progress shows a calendar of workouts, four-week trends and awards.

There is no login. Workouts, food, weight and photos stay in the browser of the phone. Only the photo check uses a server, and that server does not save photos.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test
npm run build      # output in build/
```

Everything except the AI photo check works without any settings. For the photo check, copy `.env.example` to `.env` and fill it in.

## Put it online (Netlify)

This folder is its own site, separate from the portfolio in the same repository.

1. In Netlify, add a new site from this repository.
2. Set **Base directory** to `gym-app`. The build settings come from `netlify.toml`.
3. Add these environment variables:

| Name | What it is |
| --- | --- |
| `ANTHROPIC_API_KEY` | Key from the Anthropic Console |
| `AI_MODEL` | ID of the model that looks at the photos. It must accept images and structured output |
| `ACCESS_CODES` | One code per member, separated by commas, each at least 8 characters |
| `WEEKLY_LIMIT` | AI checks per code per week. Default 2, and `0` pauses the photo check |

Make a code with `openssl rand -hex 6`. Give every member their own, because the weekly limit counts per code. To stop one member, take their code out and deploy again.

Set a monthly spending limit in the Anthropic Console too. That is the last guard if a code leaks.

## Put it online (Vercel)

Import this repository as a new Vercel project and set **Root Directory** to `gym-app`. The rest comes from `vercel.json`. Everything works there except the AI photo check: its server part is written for Netlify Functions and Netlify Blobs, so on Vercel the app says that the check is not working and keeps the photos on the phone.

## The weekly plan check

Once a week, after at least two workouts, the app reads the logged sets and changes the plan by itself (`src/logic/tune.js`). It makes at most three changes, says why, and every change can be undone on Today or in Progress. Members can turn it off in Settings.

- An exercise with every set done three times in a row gets one more set. Not for members with a medical condition.
- A lift that has not moved for three workouts is replaced by another one for the same muscles. Never the lift a member picked as their goal.
- When workouts are often left unfinished, the smaller exercises get one set less.
- An extra set that did not help is taken away again.

These are fixed rules, not AI. Nothing leaves the phone.

## The 3D figure

- `src/motion/moves.js` has the poses, the words and the common mistake of each exercise. `stage.js` draws them with three.js.
- A man or a woman shows the exercises. The answer in the setup picks one, and the member can change it in Settings (`src/logic/figure.js`).
- `director.js` moves the camera: the whole body first, then the working muscle, the other side and the joint, one for each rep. `marks.js` draws the joint angle, the path of the weight, the muscle names and the lines of a mistake. `life.js` makes the figure breathe, blink, sweat and shake.
- `public/man/` and `public/woman/` are the bodies: `body.bin` is the shape, `relief.webp` the folds of the skin and `skin.webp` its colour. `node tools/body.mjs <path to a MakeHuman checkout> [man|woman]` makes them (needs ffmpeg).
- `public/moves/man/` and `public/moves/woman/` are still pictures, for lists and for phones without 3D. Run `node tools/stills.mjs` after changing a pose or a body (needs Playwright).
- `src/motion/shots.js` says from where the working muscle is seen best. `node tools/angles.mjs` measures it again (needs Playwright). `MUSCLE` in `moves.js` replaces some of them by hand.
- The body is made from the base mesh and targets of [MakeHuman](https://github.com/makehumancommunity/makehuman), which are free to use (CC0).
- `node tools/check-moves.mjs [man|woman]` checks all 72 for feet and hands that slip, joints that fold too far, a body that would fall over, and parts that go through the floor or the equipment. Run it after changing a pose.
- The poses were made by hand and compared with the written guidance under Sources. No trainer has looked at them yet.
- If a phone takes the graphics memory away, the still pictures stand in until it comes back (`src/motion/painter.js`).

## The training and food rules

They are in `src/logic/plan.js`, `progress.js` and `nutrition.js`.

- Breaks are 3 minutes for strength, 90 seconds for muscle and fat loss, and 75 seconds for small exercises.
- For the muscle goal, members with some experience get about 10 sets a week for each muscle when they train four days. Beginners get less. A helper muscle counts half.
- Protein, the speed of weight loss and the speed of weight gain follow the papers under Sources.

## On an iPhone

- An app on the Home Screen has its own empty storage. So the first screen tells new members to add it before they type anything in, and offers **Restore backup** to those who used it in Safari before.
- Safari can clear the data of a website that was not opened for a week. An app on the Home Screen is not affected.
- The beeps follow the silent switch.
- Safari has open reports of pages that turn black when it blends two screens with 3D on them. There the new screen fades in with plain CSS instead (`src/ui/morph.js`).

## Good to know

- Photos and logs are lost if the browser data is cleared. Members should use **Settings, Create backup** now and then.
- A failed AI check gives the use back, up to three times the weekly limit in attempts. After that the code waits until Monday.
- The first check-in is only saved. The AI compares from the second one.
- The AI company may keep the photos it receives for up to 30 days. The app says so and asks before the first upload. Check the data retention setting of your own API account.
- Plan changes suggested by the AI happen only after the member taps yes.
- Members under 18 do not get the AI check, a calorie cut or a calorie surplus.
- The app gives general fitness guidance and is not medical advice. Have a qualified trainer look at the plans before you offer it to members.

## Where things are

- `src/logic/` training, food and goal rules, with no browser code
- `src/screens/` one file per screen
- `src/ui/` the parts the screens share
- `src/motion/` the 3D figure and its moves
- `src/store.js`, `src/photos.js` what is saved on the phone
- `server/`, `netlify/functions/` the photo check

## Sources

Training and food:

- Sets, weights and frequency: [ACSM position stand 2026](https://doi.org/10.1249/MSS.0000000000003897), [weekly sets, Pelland and others](https://doi.org/10.1007/s40279-025-02344-w)
- Breaks: [Singer and others 2024](https://doi.org/10.3389/fspor.2024.1429789)
- Protein: [Morton and others 2018](https://doi.org/10.1136/bjsports-2017-097608), [ISSN position stand 2017](https://jissn.biomedcentral.com/articles/10.1186/s12970-017-0177-8)
- Speed of weight loss: [Garthe and others 2011](https://doi.org/10.1123/ijsnem.21.2.97). Speed of weight gain: [Iraki and others 2019](https://doi.org/10.3390/sports7070154)

Form of the exercises:

- Squat: [ACE](https://www.acefitness.org/resources/everyone/exercise-library/11/back-squat/). Lunge: [Journal of Applied Biomechanics](https://doi.org/10.1123/jab.2021-0313). Step-up: [Human Kinetics](https://us.humankinetics.com/blogs/excerpt/step-up). Leg press: [NASM](https://www.nasm.org/resource-center/exercise-library/leg-press)
- Deadlift: [ACE](https://www.acefitness.org/continuing-education/certified/december-2024/8762/the-ace-do-it-better-series-the-deadlift/). Romanian deadlift: [NASM](https://blog.nasm.org/romanian-deadlift-basics). Hip thrust: [Bret Contreras](https://bretcontreras.com/how-to-hip-thrust/). Glute bridge: [ACE](https://www.acefitness.org/resources/everyone/exercise-library/66/glute-bridge/)
- Bench press: [Frontiers in Physiology](https://doi.org/10.3389/fphys.2024.1393235). Bench dip: [IJERPH](https://doi.org/10.3390/ijerph192013211). Pike push-up: [NASM](https://www.nasm.org/resource-center/exercise-library/pike-push-up)
- Barbell row: [Human Kinetics](https://us.humankinetics.com/blogs/excerpt/bent-over-row). Pulldown: [NASM](https://blog.nasm.org/biomechanics-of-the-lat-pulldown). Face pull: [NASM](https://www.nasm.org/resource-center/exercise-library/face-pull). Lateral raise: [ACE](https://www.acefitness.org/resources/everyone/exercise-library/26/lateral-raise/)
- Crunch: [Mayo Clinic](https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/abdominal-crunch/vid-20084664). Dead bug: [UCLA Health](https://www.uclahealth.org/sports-performance/core-and-abs-exercise-technique). Hanging knee raise: [Healthline](https://www.healthline.com/health/fitness/hanging-knee-raises)

Open points: the sources do not agree on the bench angle for incline presses (the app uses 30 degrees, ACE says 45 to 60). No good source was found for the leg curl and leg extension machines, the reverse fly, the superman and the towel moves.

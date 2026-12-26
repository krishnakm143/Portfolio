# Next Rep

A phone-first gym app for members. It plans the workout, raises the weight when all reps are done, tracks food and body weight, and compares weekly progress photos with the help of AI. A moving 3D figure shows how to get set, each part of the movement and the most common mistake for each of the 71 exercises. During a workout it counts the reps, and it times holds and breaks.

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

## The weekly plan check

Once a week, after at least two workouts, the app reads the logged sets and changes the plan by itself (`src/logic/tune.js`). It makes at most three changes, says why, and every change can be undone on Today or in Progress. Members can turn it off in Settings.

- An exercise with every set done three times in a row gets one more set. Not for members with a medical condition.
- A lift that has not moved for three workouts is replaced by another one for the same muscles. Never the lift a member picked as their goal.
- When workouts are often left unfinished, the smaller exercises get one set less.
- An extra set that did not help is taken away again.

These are fixed rules, not AI. Nothing leaves the phone.

## The 3D figure

- `src/motion/moves.js` has the poses, the words and the common mistake of each exercise. `stage.js` draws them with three.js.
- `public/body.bin` and `public/body.webp` are the body. `node tools/body.mjs <path to a MakeHuman checkout>` makes them (needs ffmpeg).
- `public/moves/*.webp` are still pictures, for lists and for phones without 3D. Run `node tools/stills.mjs` after changing a pose (needs Playwright).
- The body is made from the base mesh and targets of [MakeHuman](https://github.com/makehumancommunity/makehuman), which are free to use (CC0).
- `node tools/check-moves.mjs` checks all 71 for feet and hands that slip, joints that fold too far, a body that would fall over, and parts that go through the floor or the equipment. Run it after changing a pose.
- The poses were made by hand and have not been checked by a trainer.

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
- `src/motion/` the 3D figure and its moves
- `src/store.js`, `src/photos.js` what is saved on the phone
- `server/`, `netlify/functions/` the photo check

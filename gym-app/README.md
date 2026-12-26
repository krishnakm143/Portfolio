# Next Rep

A phone-first gym app for members. It plans the workout, raises the weight when all reps are done, tracks food and body weight, and compares weekly progress photos with the help of AI.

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
- `src/store.js`, `src/photos.js` what is saved on the phone
- `server/`, `netlify/functions/` the photo check

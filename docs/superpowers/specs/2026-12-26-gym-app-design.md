# Agla Rep: gym web app design

## Why

Most gym-goers stall because they guess: which exercises today, what weight, how much to eat, whether anything is changing.
The app removes the guess. "Faster" means no wasted sessions: the next weight, the next calorie target and the next change to the plan come from the user's own logs.

For: an individual user on their phone, in Hinglish. No login.

## Goals

1. **Setup.** Goal (fat loss, muscle, strength), age, sex, height, weight, target, experience, days per week, equipment, health flag.
2. **Today's workout.** Opens on the next session with exercises, sets, reps and weight. Tap a set when it is done; the rest timer starts itself.
3. **Auto progress.** Every rep done: the weight goes up next time. Missed twice in a row at one weight: it drops 10%. Missed once: same again.
4. **Food.** Daily calorie and protein target with quick add. The target moves weekly from the real weight trend.
5. **Progress.** Weight graph, strength records, weekly streak, estimated goal date.
6. **Weekly photo check-in.** Front, side and back photos with the last photo as a faint overlay. The AI compares today with last week, about four weeks ago and day one, along with weight and strength data. It says what looks different and may suggest extra sets. The plan changes only when the user taps yes.
7. Works offline (except the AI check). Export and restore a backup.

## Non-goals (first version)

Payments, attendance, trainer panel or chat, accounts, sync between phones, a free-form AI chat.

## Anti-goals

- Crash dieting. Loss is capped at 1% of body weight a week, the deficit at 25% of maintenance, with floors of 1500 kcal (men) and 1200 kcal (women, or sex not given: 1350).
- Body scoring or shaming. No ratings, no body fat percentage, no centimetres guessed from a photo.
- False certainty. When a photo difference is not clear, the app says so.
- Touching the live portfolio. Everything lives in `gym-app/`, with its own packages, tests and Netlify site.

## Safety rules

- Under 18: maintenance calories only and no AI photo check.
- A health condition or injury: maintenance calories and a "talk to a doctor first" note until the user says a doctor cleared them.
- BMI under 18.5: no calorie cut. A target weight under BMI 18.5 is refused.

## Approaches for the photo check

- **A. Small server calls the AI** with the owner's key, access codes and a weekly limit. Costs the owner per check. **Chosen.**
- **B. Each user brings an AI key.** Free for the owner, too hard for normal users.
- **C. Photo comparison without AI.** Free, but no guidance. The side-by-side view from C is included anyway, and it works offline.

The user handed over the choice ("plan bana and start working"), after A was recommended.

## How the photo check works

- Photos are cropped to 3:4, resized to 768x1024 JPEG in the phone (this also strips location data) and stored in the phone.
- The first check-in is the baseline. It makes no AI call because there is nothing to compare.
- Before the first upload the app says where the photos go, that our server does not keep them and that the AI company may keep data for up to 30 days, and asks for a yes.
- If the AI call fails, the photos are still saved and the check can be retried.
- The server needs a valid access code, limits each code per week, and stores only counters under a hashed code. It never stores or logs photos.
- Server settings: `ANTHROPIC_API_KEY`, `AI_MODEL`, `ACCESS_CODES`, `WEEKLY_LIMIT` (default 2: one check and one retry).

## Look

One idea carries the design: **the loaded barbell**. For barbell lifts the app draws the bar with the plates to load on each side, in competition plate colours (red 25, blue 20, yellow 15, green 10, white 5). It is both the picture and the instruction.

- Colour: concrete `#dfe4e8`, chalk `#f7f9fa`, ink navy `#16233a`, plate blue `#1450b4` for actions, plate red `#c62330`, plate yellow `#f3b61f`, plate green `#1d8348`.
- Type: Saira variable. Condensed and heavy for numbers, normal width for text.
- Layout: one left-aligned column for a phone, four tabs at the bottom: Aaj, Khana, Photo, Progress.
- Motion: only answers to a tap (plates slide on when the weight changes). Off with reduced motion.

## Left to the builder

Exercise list, food list, exact copy, file layout.

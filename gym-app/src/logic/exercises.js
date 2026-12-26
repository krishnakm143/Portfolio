// `start` is the first working weight of a new male lifter as a share of body weight, on the low side.
// `gym` needs a bench, bar or stand that a home set of dumbbells does not have.
// `hard` is too much for someone new. `small` trains one joint, so it never leads a day.
// Within a pattern the best choice comes first.
export const EXERCISES = [
  {id: "barbell-squat", name: "Barbell Back Squat", pattern: "squat", muscles: ["legs", "glutes", "core"], kind: "barbell", step: 5, start: 0.45, cue: "Chest up, knees follow your toes."},
  {id: "leg-press", name: "Leg Press", pattern: "squat", muscles: ["legs", "glutes"], kind: "machine", step: 5, start: 0.8, cue: "Keep your lower back on the seat and never lock your knees."},
  {id: "goblet-squat", name: "Goblet Squat", pattern: "squat", muscles: ["legs", "glutes", "core"], kind: "dumbbell", step: 2.5, start: 0.18, cue: "Hold the dumbbell against your chest and sit down deep."},
  {id: "sumo-squat", name: "Dumbbell Sumo Squat", pattern: "squat", muscles: ["legs", "glutes"], kind: "dumbbell", step: 2.5, start: 0.2, cue: "Feet wide, toes out, go straight down."},
  {id: "bodyweight-squat", name: "Bodyweight Squat", pattern: "squat", muscles: ["legs", "glutes"], kind: "bodyweight", step: 1, cue: "Sit back as if onto a chair, heels on the floor."},
  {id: "wall-sit", name: "Wall Sit", pattern: "squat", muscles: ["legs"], kind: "timed", step: 5, cue: "Back flat on the wall, knees at 90 degrees."},
  {id: "leg-extension", name: "Leg Extension", pattern: "squat", muscles: ["legs"], kind: "machine", step: 5, start: 0.25, small: true, cue: "Hold for a second at the top, lower slowly."},

  {id: "romanian-deadlift", name: "Romanian Deadlift", pattern: "hinge", muscles: ["glutes", "legs", "back"], kind: "barbell", step: 5, start: 0.45, cue: "Push your hips back with a flat back. Stop when you feel the stretch behind your thighs."},
  {id: "deadlift", name: "Deadlift", pattern: "hinge", muscles: ["glutes", "back", "legs"], kind: "barbell", step: 5, start: 0.6, hard: true, cue: "Bar close to your legs, stand up with a flat back."},
  {id: "dumbbell-romanian-deadlift", name: "Dumbbell Romanian Deadlift", pattern: "hinge", muscles: ["glutes", "legs", "back"], kind: "dumbbell", step: 2.5, start: 0.15, cue: "Dumbbells close to your thighs, push your hips back."},
  {id: "hip-thrust", name: "Barbell Hip Thrust", pattern: "hinge", muscles: ["glutes", "legs"], kind: "barbell", step: 5, start: 0.5, cue: "Shins upright at the top, squeeze your glutes for one second."},
  {id: "glute-bridge", name: "Glute Bridge", pattern: "hinge", muscles: ["glutes", "legs"], kind: "bodyweight", step: 1, cue: "Push through your heels and squeeze your glutes at the top."},
  {id: "single-leg-glute-bridge", name: "Single Leg Glute Bridge", pattern: "hinge", muscles: ["glutes", "legs"], kind: "bodyweight", step: 1, hard: true, cue: "One leg in the air, hips level. Reps are for each leg."},
  {id: "backpack-good-morning", name: "Backpack Good Morning", pattern: "hinge", muscles: ["glutes", "legs", "back"], kind: "bodyweight", step: 1, cue: "Hug the bag to your chest, push your hips back and bend."},
  {id: "leg-curl", name: "Leg Curl", pattern: "hinge", muscles: ["legs"], kind: "machine", step: 5, start: 0.2, small: true, cue: "Pull your heels towards your hips, return slowly."},

  {id: "bench-press", name: "Barbell Bench Press", pattern: "push_h", muscles: ["chest", "arms", "shoulders"], kind: "barbell", step: 2.5, start: 0.35, cue: "Squeeze your shoulder blades back, bring the bar to your chest."},
  {id: "dumbbell-bench-press", name: "Dumbbell Bench Press", pattern: "push_h", muscles: ["chest", "arms", "shoulders"], kind: "dumbbell", step: 2.5, start: 0.14, gym: true, cue: "Elbows at 45 degrees, both arms level."},
  {id: "incline-dumbbell-press", name: "Incline Dumbbell Press", pattern: "push_h", muscles: ["chest", "shoulders", "arms"], kind: "dumbbell", step: 2.5, start: 0.12, gym: true, cue: "Bench at 30 degrees, chest up."},
  {id: "chest-press", name: "Machine Chest Press", pattern: "push_h", muscles: ["chest", "arms", "shoulders"], kind: "machine", step: 5, start: 0.35, cue: "Handles in line with your chest, shoulders down."},
  {id: "dumbbell-floor-press", name: "Dumbbell Floor Press", pattern: "push_h", muscles: ["chest", "arms", "shoulders"], kind: "dumbbell", step: 2.5, start: 0.13, cue: "Lie on the floor and let your elbows touch it gently."},
  {id: "push-up", name: "Push-Up", pattern: "push_h", muscles: ["chest", "arms", "shoulders", "core"], kind: "bodyweight", step: 1, hard: true, cue: "One straight line from head to heels."},
  {id: "incline-push-up", name: "Incline Push-Up", pattern: "push_h", muscles: ["chest", "arms", "shoulders"], kind: "bodyweight", step: 1, cue: "Hands on a strong table or bed, body straight."},
  {id: "knee-push-up", name: "Knee Push-Up", pattern: "push_h", muscles: ["chest", "arms", "shoulders"], kind: "bodyweight", step: 1, cue: "Knees on the floor, do not let your hips drop."},

  {id: "overhead-press", name: "Barbell Overhead Press", pattern: "push_v", muscles: ["shoulders", "arms", "core"], kind: "barbell", step: 2.5, start: 0.25, cue: "Brace your stomach, press the bar straight up close to your face."},
  {id: "dumbbell-shoulder-press", name: "Dumbbell Shoulder Press", pattern: "push_v", muscles: ["shoulders", "arms"], kind: "dumbbell", step: 2.5, start: 0.1, cue: "Do not arch your back, lower the dumbbells to ear level."},
  {id: "shoulder-press-machine", name: "Machine Shoulder Press", pattern: "push_v", muscles: ["shoulders", "arms"], kind: "machine", step: 5, start: 0.25, cue: "Back against the seat, lower slowly."},
  {id: "pike-push-up", name: "Pike Push-Up", pattern: "push_v", muscles: ["shoulders", "arms"], kind: "bodyweight", step: 1, hard: true, cue: "Hips high, elbows back, lower your head just in front of your hands."},
  {id: "backpack-overhead-press", name: "Backpack Overhead Press", pattern: "push_v", muscles: ["shoulders", "arms"], kind: "bodyweight", step: 1, cue: "Fill the bag with books and push it straight up."},

  {id: "barbell-row", name: "Barbell Row", pattern: "pull_h", muscles: ["back", "arms"], kind: "barbell", step: 2.5, start: 0.3, cue: "Back flat, pull the bar to your lower ribs."},
  {id: "cable-row", name: "Seated Cable Row", pattern: "pull_h", muscles: ["back", "arms"], kind: "machine", step: 5, start: 0.4, cue: "Elbows back, squeeze your shoulder blades together."},
  {id: "dumbbell-row", name: "One Arm Dumbbell Row", pattern: "pull_h", muscles: ["back", "arms"], kind: "dumbbell", step: 2.5, start: 0.16, cue: "One hand on a support, elbow towards your hip. Reps are for each arm."},
  {id: "backpack-row", name: "Backpack Row", pattern: "pull_h", muscles: ["back", "arms"], kind: "bodyweight", step: 1, cue: "Fill the bag, keep your back flat and pull it to your stomach."},
  {id: "towel-row", name: "Towel Row", pattern: "pull_h", muscles: ["back", "arms"], kind: "bodyweight", step: 1, cue: "Loop the towel around a strong post, lean back and pull."},

  {id: "lat-pulldown", name: "Lat Pulldown", pattern: "pull_v", muscles: ["back", "arms"], kind: "machine", step: 5, start: 0.45, cue: "Bring the bar to your chest, do not swing back."},
  {id: "pull-up", name: "Pull-Up", pattern: "pull_v", muscles: ["back", "arms"], kind: "bodyweight", step: 1, gym: true, hard: true, cue: "Hang fully, then pull until your chin is over the bar."},
  {id: "dumbbell-pullover", name: "Dumbbell Pullover", pattern: "pull_v", muscles: ["back", "chest"], kind: "dumbbell", step: 2.5, start: 0.12, cue: "Elbows slightly bent, lower the dumbbell behind your head."},
  {id: "superman-pull", name: "Superman Pull", pattern: "pull_v", muscles: ["back", "glutes"], kind: "bodyweight", step: 1, cue: "Lie face down, lift your chest and pull your elbows to your waist."},
  {id: "reverse-snow-angel", name: "Reverse Snow Angel", pattern: "pull_v", muscles: ["back", "shoulders"], kind: "bodyweight", step: 1, cue: "Lie face down and sweep your arms from your head to your hips."},

  {id: "dumbbell-lunge", name: "Dumbbell Reverse Lunge", pattern: "lunge", muscles: ["legs", "glutes"], kind: "dumbbell", step: 2.5, start: 0.08, cue: "Step back, chest up. Reps are for each leg."},
  {id: "bulgarian-split-squat", name: "Bulgarian Split Squat", pattern: "lunge", muscles: ["legs", "glutes"], kind: "bodyweight", step: 1, hard: true, cue: "Back foot on a chair, go straight down. Reps are for each leg."},
  {id: "reverse-lunge", name: "Reverse Lunge", pattern: "lunge", muscles: ["legs", "glutes"], kind: "bodyweight", step: 1, cue: "Step back until your knee is close to the floor. Reps are for each leg."},
  {id: "step-up", name: "Step-Up", pattern: "lunge", muscles: ["legs", "glutes"], kind: "bodyweight", step: 1, cue: "Use a strong step and push up with the top leg. Reps are for each leg."},

  {id: "pec-deck", name: "Pec Deck Fly", pattern: "chest_iso", muscles: ["chest"], kind: "machine", step: 5, start: 0.25, small: true, cue: "Elbows slightly bent, squeeze your chest to bring them together."},
  {id: "dumbbell-fly", name: "Dumbbell Floor Fly", pattern: "chest_iso", muscles: ["chest", "shoulders"], kind: "dumbbell", step: 2.5, start: 0.06, small: true, cue: "Elbows slightly bent, open your arms slowly."},
  {id: "wide-push-up", name: "Wide Push-Up", pattern: "chest_iso", muscles: ["chest", "shoulders"], kind: "bodyweight", step: 1, small: true, hard: true, cue: "Hands wider than your shoulders, body straight."},
  {id: "wall-push-up", name: "Wall Push-Up", pattern: "chest_iso", muscles: ["chest", "arms"], kind: "bodyweight", step: 1, small: true, cue: "Stand one step from the wall and bring your chest to it."},

  {id: "lateral-raise", name: "Dumbbell Lateral Raise", pattern: "delt_iso", muscles: ["shoulders"], kind: "dumbbell", step: 2.5, start: 0.045, small: true, cue: "Lead with your elbows, stop at shoulder height, no jerking."},
  {id: "face-pull", name: "Cable Face Pull", pattern: "delt_iso", muscles: ["shoulders", "back"], kind: "machine", step: 5, start: 0.15, small: true, cue: "Pull the rope to your face, elbows high."},
  {id: "rear-delt-fly", name: "Dumbbell Rear Delt Fly", pattern: "delt_iso", muscles: ["shoulders", "back"], kind: "dumbbell", step: 2.5, start: 0.04, small: true, cue: "Bend forward and open your arms to the sides."},
  {id: "bottle-lateral-raise", name: "Water Bottle Lateral Raise", pattern: "delt_iso", muscles: ["shoulders"], kind: "bodyweight", step: 1, small: true, cue: "Use full bottles and lift to shoulder height."},
  {id: "prone-y-raise", name: "Prone Y Raise", pattern: "delt_iso", muscles: ["shoulders", "back"], kind: "bodyweight", step: 1, small: true, cue: "Lie face down and lift your arms in a Y shape."},

  {id: "barbell-curl", name: "Barbell Curl", pattern: "biceps", muscles: ["arms"], kind: "barbell", step: 2.5, start: 0.18, small: true, cue: "Elbows by your sides, do not swing your back."},
  {id: "dumbbell-curl", name: "Dumbbell Curl", pattern: "biceps", muscles: ["arms"], kind: "dumbbell", step: 2.5, start: 0.08, small: true, cue: "Keep your elbows still, lower slowly."},
  {id: "hammer-curl", name: "Hammer Curl", pattern: "biceps", muscles: ["arms"], kind: "dumbbell", step: 2.5, start: 0.08, small: true, cue: "Palms facing in, elbows still."},
  {id: "cable-curl", name: "Cable Curl", pattern: "biceps", muscles: ["arms"], kind: "machine", step: 5, start: 0.18, small: true, cue: "Elbows by your sides, squeeze at the top."},
  {id: "backpack-curl", name: "Backpack Curl", pattern: "biceps", muscles: ["arms"], kind: "bodyweight", step: 1, small: true, cue: "Hold the bag's handle, elbows by your sides."},
  {id: "towel-curl", name: "Towel Curl", pattern: "biceps", muscles: ["arms"], kind: "bodyweight", step: 1, small: true, cue: "Loop the towel under your foot, resist with the leg and pull."},

  {id: "triceps-pushdown", name: "Triceps Pushdown", pattern: "triceps", muscles: ["arms"], kind: "machine", step: 5, start: 0.2, small: true, cue: "Elbows by your sides, push all the way down."},
  {id: "overhead-triceps-extension", name: "Dumbbell Overhead Triceps Extension", pattern: "triceps", muscles: ["arms"], kind: "dumbbell", step: 2.5, start: 0.1, small: true, cue: "One dumbbell in both hands, elbows pointing forward."},
  {id: "triceps-kickback", name: "Dumbbell Triceps Kickback", pattern: "triceps", muscles: ["arms"], kind: "dumbbell", step: 2.5, start: 0.05, small: true, cue: "Bend forward, keep the elbow still and straighten your arm."},
  {id: "diamond-push-up", name: "Diamond Push-Up", pattern: "triceps", muscles: ["arms", "chest"], kind: "bodyweight", step: 1, small: true, hard: true, cue: "Hands close together under your chest, elbows in."},
  {id: "knee-diamond-push-up", name: "Knee Diamond Push-Up", pattern: "triceps", muscles: ["arms", "chest"], kind: "bodyweight", step: 1, small: true, cue: "Knees on the floor, hands close together, elbows in."},
  {id: "chair-dip", name: "Chair Dip", pattern: "triceps", muscles: ["arms", "shoulders"], kind: "bodyweight", step: 1, small: true, cue: "Chair against the wall, back close to it. Stop when your elbows are at 90 degrees."},

  {id: "machine-calf-raise", name: "Machine Calf Raise", pattern: "calf", muscles: ["legs"], kind: "machine", step: 5, start: 0.5, small: true, cue: "Hold for a second at the top, full stretch at the bottom."},
  {id: "dumbbell-calf-raise", name: "Dumbbell Calf Raise", pattern: "calf", muscles: ["legs"], kind: "dumbbell", step: 2.5, start: 0.14, small: true, cue: "Rise onto your toes and hold for a second."},
  {id: "calf-raise", name: "Standing Calf Raise", pattern: "calf", muscles: ["legs"], kind: "bodyweight", step: 1, small: true, cue: "Stand on the edge of a step and lower your heels fully."},

  {id: "plank", name: "Plank", pattern: "core", muscles: ["core"], kind: "timed", step: 5, small: true, cue: "Elbows under your shoulders, do not let your hips drop."},
  {id: "cable-crunch", name: "Cable Crunch", pattern: "core", muscles: ["core"], kind: "machine", step: 5, start: 0.25, small: true, cue: "Bend from your stomach, do not pull with your arms."},
  {id: "hanging-knee-raise", name: "Hanging Knee Raise", pattern: "core", muscles: ["core"], kind: "bodyweight", step: 1, gym: true, small: true, hard: true, cue: "Hang from the bar, knees to your chest, no swinging."},
  {id: "dead-bug", name: "Dead Bug", pattern: "core", muscles: ["core"], kind: "bodyweight", step: 1, small: true, cue: "Keep your lower back on the floor and move slowly."},
  {id: "crunch", name: "Crunch", pattern: "core", muscles: ["core"], kind: "bodyweight", step: 1, small: true, cue: "Do not pull your neck, tighten your stomach."},
  {id: "side-plank", name: "Side Plank", pattern: "core", muscles: ["core"], kind: "timed", step: 5, small: true, cue: "Body in one line. The time is for each side."}
];

const KINDS = {
  gym: ["barbell", "dumbbell", "machine", "bodyweight", "timed"],
  dumbbells: ["dumbbell", "bodyweight", "timed"],
  none: ["bodyweight", "timed"]
};

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
const BAR = 20;

const byId = new Map(EXERCISES.map(item => [item.id, item]));

// Done with one leg, arm or side first and then with the other.
const ONE_DUMBBELL = ["goblet-squat", "sumo-squat", "dumbbell-row", "dumbbell-pullover", "overhead-triceps-extension"];
export const inEachHand = ({id, kind}) => kind === "dumbbell" && !ONE_DUMBBELL.includes(id);
export const hasSides = item => /each (leg|arm|side)/.test(item.cue);

export function exercise(id) {
  return byId.get(id);
}

export function fitsEquipment(item, equipment) {
  return KINDS[equipment].includes(item.kind) && (!item.gym || equipment === "gym");
}

export function candidates(pattern, equipment) {
  return EXERCISES.filter(item => item.pattern === pattern && fitsEquipment(item, equipment));
}

// Weight and reps are both tracked, but only these kinds have a weight to load.
export function hasWeight(item) {
  return item.kind !== "bodyweight" && item.kind !== "timed";
}

export function unitOf(item) {
  return hasWeight(item) ? "kg" : item.kind === "timed" ? "sec" : "reps";
}

export function platesPerSide(kg) {
  const plates = [];
  let left = (kg - BAR) / 2;
  for (const plate of PLATES) {
    while (left >= plate - 1e-6) {
      plates.push(plate);
      left -= plate;
    }
  }
  return plates;
}

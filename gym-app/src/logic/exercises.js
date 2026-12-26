// `start` is the first working weight of a new male lifter as a share of body weight, on the low side.
// `gym` needs a bench, bar or stand that a home set of dumbbells does not have.
// `hard` is too much for someone new. `small` trains one joint, so it never leads a day.
// Within a pattern the best choice comes first.
export const EXERCISES = [
  {id: "barbell-squat", name: "Barbell Back Squat", pattern: "squat", muscles: ["legs", "glutes", "core"], kind: "barbell", step: 5, start: 0.45, cue: "Seena upar, ghutne pairon ki disha mein."},
  {id: "leg-press", name: "Leg Press", pattern: "squat", muscles: ["legs", "glutes"], kind: "machine", step: 5, start: 0.8, cue: "Kamar seat se chipki rahe, ghutne lock mat karo."},
  {id: "goblet-squat", name: "Goblet Squat", pattern: "squat", muscles: ["legs", "glutes", "core"], kind: "dumbbell", step: 2.5, start: 0.18, cue: "Dumbbell seene se laga ho, neeche tak baitho."},
  {id: "sumo-squat", name: "Dumbbell Sumo Squat", pattern: "squat", muscles: ["legs", "glutes"], kind: "dumbbell", step: 2.5, start: 0.2, cue: "Pair chaude, panje bahar, seedha neeche jao."},
  {id: "bodyweight-squat", name: "Bodyweight Squat", pattern: "squat", muscles: ["legs", "glutes"], kind: "bodyweight", step: 1, cue: "Kursi par baithne jaisa neeche jao, edi zameen par."},
  {id: "wall-sit", name: "Wall Sit", pattern: "squat", muscles: ["legs"], kind: "timed", step: 5, cue: "Peeth deewar se lagi, ghutne 90 degree par."},
  {id: "leg-extension", name: "Leg Extension", pattern: "squat", muscles: ["legs"], kind: "machine", step: 5, start: 0.25, small: true, cue: "Upar ek second ruko, dheere neeche lao."},

  {id: "romanian-deadlift", name: "Romanian Deadlift", pattern: "hinge", muscles: ["glutes", "legs", "back"], kind: "barbell", step: 5, start: 0.45, cue: "Hip peeche dhakelo, kamar seedhi rakho."},
  {id: "deadlift", name: "Deadlift", pattern: "hinge", muscles: ["glutes", "back", "legs"], kind: "barbell", step: 5, start: 0.6, hard: true, cue: "Bar pair se sata ho, kamar seedhi rakhkar utho."},
  {id: "dumbbell-romanian-deadlift", name: "Dumbbell Romanian Deadlift", pattern: "hinge", muscles: ["glutes", "legs", "back"], kind: "dumbbell", step: 2.5, start: 0.15, cue: "Dumbbell jaangh ke paas, hip peeche dhakelo."},
  {id: "hip-thrust", name: "Barbell Hip Thrust", pattern: "hinge", muscles: ["glutes", "legs"], kind: "barbell", step: 5, start: 0.5, cue: "Upar glutes kas kar ek second ruko."},
  {id: "glute-bridge", name: "Glute Bridge", pattern: "hinge", muscles: ["glutes", "legs"], kind: "bodyweight", step: 1, cue: "Edi se dhakka do, upar glutes kaso."},
  {id: "single-leg-glute-bridge", name: "Single Leg Glute Bridge", pattern: "hinge", muscles: ["glutes", "legs"], kind: "bodyweight", step: 1, hard: true, cue: "Ek pair hawa mein, hip barabar rakho. Reps har pair ke hain."},
  {id: "backpack-good-morning", name: "Backpack Good Morning", pattern: "hinge", muscles: ["glutes", "legs", "back"], kind: "bodyweight", step: 1, cue: "Bag seene se lagao, hip peeche dhakel kar jhuko."},
  {id: "leg-curl", name: "Leg Curl", pattern: "hinge", muscles: ["legs"], kind: "machine", step: 5, start: 0.2, small: true, cue: "Edi hip ki taraf lao, dheere wapas jao."},

  {id: "bench-press", name: "Barbell Bench Press", pattern: "push_h", muscles: ["chest", "arms", "shoulders"], kind: "barbell", step: 2.5, start: 0.35, cue: "Kandhe peeche daba kar rakho, bar seene tak lao."},
  {id: "dumbbell-bench-press", name: "Dumbbell Bench Press", pattern: "push_h", muscles: ["chest", "arms", "shoulders"], kind: "dumbbell", step: 2.5, start: 0.14, gym: true, cue: "Kohni 45 degree par, dono haath barabar."},
  {id: "incline-dumbbell-press", name: "Incline Dumbbell Press", pattern: "push_h", muscles: ["chest", "shoulders", "arms"], kind: "dumbbell", step: 2.5, start: 0.12, gym: true, cue: "Bench 30 degree par, seena upar rakho."},
  {id: "chest-press", name: "Machine Chest Press", pattern: "push_h", muscles: ["chest", "arms", "shoulders"], kind: "machine", step: 5, start: 0.35, cue: "Handle seene ki line mein, kandhe neeche."},
  {id: "dumbbell-floor-press", name: "Dumbbell Floor Press", pattern: "push_h", muscles: ["chest", "arms", "shoulders"], kind: "dumbbell", step: 2.5, start: 0.13, cue: "Zameen par leto, kohni halke se zameen chhue."},
  {id: "push-up", name: "Push-Up", pattern: "push_h", muscles: ["chest", "arms", "shoulders", "core"], kind: "bodyweight", step: 1, hard: true, cue: "Sar se edi tak ek seedhi line."},
  {id: "incline-push-up", name: "Incline Push-Up", pattern: "push_h", muscles: ["chest", "arms", "shoulders"], kind: "bodyweight", step: 1, cue: "Haath mazboot table ya bed par, body seedhi."},
  {id: "knee-push-up", name: "Knee Push-Up", pattern: "push_h", muscles: ["chest", "arms", "shoulders"], kind: "bodyweight", step: 1, cue: "Ghutne zameen par, hip neeche na gire."},

  {id: "overhead-press", name: "Barbell Overhead Press", pattern: "push_v", muscles: ["shoulders", "arms", "core"], kind: "barbell", step: 2.5, start: 0.25, cue: "Pet kaso, bar chehre ke paas se seedha upar."},
  {id: "dumbbell-shoulder-press", name: "Dumbbell Shoulder Press", pattern: "push_v", muscles: ["shoulders", "arms"], kind: "dumbbell", step: 2.5, start: 0.1, cue: "Kamar mat modo, dumbbell kaan ke upar tak."},
  {id: "shoulder-press-machine", name: "Machine Shoulder Press", pattern: "push_v", muscles: ["shoulders", "arms"], kind: "machine", step: 5, start: 0.25, cue: "Peeth seat se lagi, dheere neeche lao."},
  {id: "pike-push-up", name: "Pike Push-Up", pattern: "push_v", muscles: ["shoulders", "arms"], kind: "bodyweight", step: 1, hard: true, cue: "Hip upar, sar haathon ke beech neeche lao."},
  {id: "backpack-overhead-press", name: "Backpack Overhead Press", pattern: "push_v", muscles: ["shoulders", "arms"], kind: "bodyweight", step: 1, cue: "Bag mein kitabein bharo, seedha upar dhakelo."},

  {id: "barbell-row", name: "Barbell Row", pattern: "pull_h", muscles: ["back", "arms"], kind: "barbell", step: 2.5, start: 0.3, cue: "Kamar seedhi, bar pet ki taraf kheencho."},
  {id: "cable-row", name: "Seated Cable Row", pattern: "pull_h", muscles: ["back", "arms"], kind: "machine", step: 5, start: 0.4, cue: "Kohni peeche, kandhe ki haddi paas lao."},
  {id: "dumbbell-row", name: "One Arm Dumbbell Row", pattern: "pull_h", muscles: ["back", "arms"], kind: "dumbbell", step: 2.5, start: 0.16, cue: "Ek haath sahare par, kohni hip ki taraf. Reps har haath ke hain."},
  {id: "backpack-row", name: "Backpack Row", pattern: "pull_h", muscles: ["back", "arms"], kind: "bodyweight", step: 1, cue: "Bag bharo, kamar seedhi rakhkar pet tak kheencho."},
  {id: "towel-row", name: "Towel Row", pattern: "pull_h", muscles: ["back", "arms"], kind: "bodyweight", step: 1, cue: "Towel mazboot khambe par lapeto, peeche jhuk kar kheencho."},

  {id: "lat-pulldown", name: "Lat Pulldown", pattern: "pull_v", muscles: ["back", "arms"], kind: "machine", step: 5, start: 0.45, cue: "Bar seene tak lao, peeche mat jhulo."},
  {id: "pull-up", name: "Pull-Up", pattern: "pull_v", muscles: ["back", "arms"], kind: "bodyweight", step: 1, gym: true, hard: true, cue: "Poora latko, thodi bar ke upar tak."},
  {id: "dumbbell-pullover", name: "Dumbbell Pullover", pattern: "pull_v", muscles: ["back", "chest"], kind: "dumbbell", step: 2.5, start: 0.12, cue: "Kohni halki mudi, dumbbell sar ke peeche tak."},
  {id: "superman-pull", name: "Superman Pull", pattern: "pull_v", muscles: ["back", "glutes"], kind: "bodyweight", step: 1, cue: "Ulta leto, seena uthao, kohni kamar tak kheencho."},
  {id: "reverse-snow-angel", name: "Reverse Snow Angel", pattern: "pull_v", muscles: ["back", "shoulders"], kind: "bodyweight", step: 1, cue: "Ulta leto, haath sar se kamar tak ghumao."},

  {id: "dumbbell-lunge", name: "Dumbbell Reverse Lunge", pattern: "lunge", muscles: ["legs", "glutes"], kind: "dumbbell", step: 2.5, start: 0.08, cue: "Peeche kadam lo, seena seedha. Reps har pair ke hain."},
  {id: "bulgarian-split-squat", name: "Bulgarian Split Squat", pattern: "lunge", muscles: ["legs", "glutes"], kind: "bodyweight", step: 1, hard: true, cue: "Pichla pair kursi par, seedha neeche jao. Reps har pair ke hain."},
  {id: "reverse-lunge", name: "Reverse Lunge", pattern: "lunge", muscles: ["legs", "glutes"], kind: "bodyweight", step: 1, cue: "Peeche kadam lo, ghutna zameen ke paas. Reps har pair ke hain."},
  {id: "step-up", name: "Step-Up", pattern: "lunge", muscles: ["legs", "glutes"], kind: "bodyweight", step: 1, cue: "Mazboot seedhi par, upar wale pair se utho. Reps har pair ke hain."},

  {id: "pec-deck", name: "Pec Deck Fly", pattern: "chest_iso", muscles: ["chest"], kind: "machine", step: 5, start: 0.25, small: true, cue: "Kohni halki mudi, seena kas kar paas lao."},
  {id: "dumbbell-fly", name: "Dumbbell Floor Fly", pattern: "chest_iso", muscles: ["chest", "shoulders"], kind: "dumbbell", step: 2.5, start: 0.06, small: true, cue: "Kohni halki mudi, dheere kholo."},
  {id: "wide-push-up", name: "Wide Push-Up", pattern: "chest_iso", muscles: ["chest", "shoulders"], kind: "bodyweight", step: 1, small: true, hard: true, cue: "Haath kandhon se chaude, body seedhi."},
  {id: "wall-push-up", name: "Wall Push-Up", pattern: "chest_iso", muscles: ["chest", "arms"], kind: "bodyweight", step: 1, small: true, cue: "Deewar se ek kadam door, seena deewar tak lao."},

  {id: "lateral-raise", name: "Dumbbell Lateral Raise", pattern: "delt_iso", muscles: ["shoulders"], kind: "dumbbell", step: 2.5, start: 0.045, small: true, cue: "Kandhe ki height tak, jhatka mat do."},
  {id: "face-pull", name: "Cable Face Pull", pattern: "delt_iso", muscles: ["shoulders", "back"], kind: "machine", step: 5, start: 0.15, small: true, cue: "Rope chehre tak kheencho, kohni upar."},
  {id: "rear-delt-fly", name: "Dumbbell Rear Delt Fly", pattern: "delt_iso", muscles: ["shoulders", "back"], kind: "dumbbell", step: 2.5, start: 0.04, small: true, cue: "Aage jhuko, haath side mein kholo."},
  {id: "bottle-lateral-raise", name: "Water Bottle Lateral Raise", pattern: "delt_iso", muscles: ["shoulders"], kind: "bodyweight", step: 1, small: true, cue: "Bhari bottle, kandhe ki height tak uthao."},
  {id: "prone-y-raise", name: "Prone Y Raise", pattern: "delt_iso", muscles: ["shoulders", "back"], kind: "bodyweight", step: 1, small: true, cue: "Ulta leto, haath Y shape mein upar uthao."},

  {id: "barbell-curl", name: "Barbell Curl", pattern: "biceps", muscles: ["arms"], kind: "barbell", step: 2.5, start: 0.18, small: true, cue: "Kohni body se lagi, kamar mat jhulao."},
  {id: "dumbbell-curl", name: "Dumbbell Curl", pattern: "biceps", muscles: ["arms"], kind: "dumbbell", step: 2.5, start: 0.08, small: true, cue: "Kohni ek jagah, dheere neeche lao."},
  {id: "hammer-curl", name: "Hammer Curl", pattern: "biceps", muscles: ["arms"], kind: "dumbbell", step: 2.5, start: 0.08, small: true, cue: "Hatheli andar ki taraf, kohni ek jagah."},
  {id: "cable-curl", name: "Cable Curl", pattern: "biceps", muscles: ["arms"], kind: "machine", step: 5, start: 0.18, small: true, cue: "Kohni body se lagi, upar kaso."},
  {id: "backpack-curl", name: "Backpack Curl", pattern: "biceps", muscles: ["arms"], kind: "bodyweight", step: 1, small: true, cue: "Bag ka handle pakdo, kohni body se lagi."},
  {id: "towel-curl", name: "Towel Curl", pattern: "biceps", muscles: ["arms"], kind: "bodyweight", step: 1, small: true, cue: "Towel pair ke neeche phasao, pair se rok kar kheencho."},

  {id: "triceps-pushdown", name: "Triceps Pushdown", pattern: "triceps", muscles: ["arms"], kind: "machine", step: 5, start: 0.2, small: true, cue: "Kohni body se lagi, neeche tak dabao."},
  {id: "overhead-triceps-extension", name: "Dumbbell Overhead Triceps Extension", pattern: "triceps", muscles: ["arms"], kind: "dumbbell", step: 2.5, start: 0.1, small: true, cue: "Dono haath se ek dumbbell, kohni aage ki taraf."},
  {id: "triceps-kickback", name: "Dumbbell Triceps Kickback", pattern: "triceps", muscles: ["arms"], kind: "dumbbell", step: 2.5, start: 0.05, small: true, cue: "Aage jhuko, kohni ek jagah, haath seedha karo."},
  {id: "diamond-push-up", name: "Diamond Push-Up", pattern: "triceps", muscles: ["arms", "chest"], kind: "bodyweight", step: 1, small: true, hard: true, cue: "Haath seene ke neeche paas paas, kohni andar."},
  {id: "chair-dip", name: "Chair Dip", pattern: "triceps", muscles: ["arms", "shoulders"], kind: "bodyweight", step: 1, small: true, cue: "Mazboot kursi deewar se lagao, kohni peeche modo."},

  {id: "machine-calf-raise", name: "Machine Calf Raise", pattern: "calf", muscles: ["legs"], kind: "machine", step: 5, start: 0.5, small: true, cue: "Upar ek second ruko, neeche poora stretch."},
  {id: "dumbbell-calf-raise", name: "Dumbbell Calf Raise", pattern: "calf", muscles: ["legs"], kind: "dumbbell", step: 2.5, start: 0.14, small: true, cue: "Panje par upar utho, ek second ruko."},
  {id: "calf-raise", name: "Standing Calf Raise", pattern: "calf", muscles: ["legs"], kind: "bodyweight", step: 1, small: true, cue: "Seedhi ke kinare par, edi poori neeche lao."},

  {id: "plank", name: "Plank", pattern: "core", muscles: ["core"], kind: "timed", step: 5, small: true, cue: "Kohni kandhe ke neeche, hip na gire."},
  {id: "cable-crunch", name: "Cable Crunch", pattern: "core", muscles: ["core"], kind: "machine", step: 5, start: 0.25, small: true, cue: "Pet se mudo, haath se mat kheencho."},
  {id: "hanging-knee-raise", name: "Hanging Knee Raise", pattern: "core", muscles: ["core"], kind: "bodyweight", step: 1, gym: true, small: true, hard: true, cue: "Bar se latko, ghutne seene tak, jhulo mat."},
  {id: "dead-bug", name: "Dead Bug", pattern: "core", muscles: ["core"], kind: "bodyweight", step: 1, small: true, cue: "Kamar zameen se chipki rahe, dheere chalo."},
  {id: "crunch", name: "Crunch", pattern: "core", muscles: ["core"], kind: "bodyweight", step: 1, small: true, cue: "Gardan mat kheencho, pet kaso."},
  {id: "side-plank", name: "Side Plank", pattern: "core", muscles: ["core"], kind: "timed", step: 5, small: true, cue: "Body ek line mein. Time har side ka hai."}
];

const KINDS = {
  gym: ["barbell", "dumbbell", "machine", "bodyweight", "timed"],
  dumbbells: ["dumbbell", "bodyweight", "timed"],
  none: ["bodyweight", "timed"]
};

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
const BAR = 20;

const byId = new Map(EXERCISES.map(item => [item.id, item]));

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

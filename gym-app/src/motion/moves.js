import {add, mix} from "./body.js";
import {bag, barbell, bench, board, bottles, box, cable, dumbbells, handle, highBar, machineSeat, mat, oneBell, pack, rod, roller, seatBox, step, wall} from "./props.js";

// a is the start of a rep and b the far end. `down` moves start at the top.
// say: what to do on the way to b, and on the way back.
// wrong: the most common mistake as a changed pose, where to look, what it is and how to fix it.
const STAND = {hip: [0, 90], foot: [0, 8, 11]};
const FLOOR = {hip: [0, 11], lean: -90, foot: [36, 8, 12], knee: [0.3, 1, 0.1]};
const BENCH = {hip: [0, 55], lean: -90, foot: [38, 8, 20], knee: [1, 0.8, 0.2]};
const SEAT = {hip: [0, 52], foot: [40, 8, 14], knee: [0.6, 1, 0.1]};
const PRONE = {hip: [0, 12.5], lean: 87, head: -14, leg: [-90, 3, -90, 3], toe: -150};
const HANG = [0, 9, 2, 3];
const LYING = {side: [16, 14], front: [58, 30]};

// A straight body from the toes to the shoulders, `angle` degrees off the floor.
function straight(angle, foot = [-82, 20], legs = 82.6) {
  const [cos, sin] = [Math.cos(angle * Math.PI / 180), Math.sin(angle * Math.PI / 180)];
  return {hip: [foot[0] + legs * cos, foot[1] + legs * sin], lean: 90 - angle, foot: [...foot, 9], toe: -72, head: -12};
}

// The same from the knees.
function onKnees(angle) {
  const [cos, sin] = [Math.cos(angle * Math.PI / 180), Math.sin(angle * Math.PI / 180)];
  return {hip: [-40 + 42 * cos, 8 + 42 * sin], lean: 90 - angle, leg: [angle - 90, 3, -118, 3], toe: -125, head: -12};
}

const squat = {
  work: ["quads", "glutes"], down: true, say: ["Sit back and down", "Push the floor away"], trail: "pelvis"
};
const hinge = {
  work: ["hams", "glutes"], down: true, say: ["Push your hips back", "Drive your hips forward"], trail: "hands",
  a: {...STAND, lean: 3, hang: [9.5, 22]},
  b: {...STAND, hip: [-25, 84], lean: 70, head: -18, hang: [5, 22]},
  via: {hang: [10, 22]}
};
const roundBack = (lean = 72) => ({b: {bend: 58, lean, head: 14}, spot: "back", text: "Your back is rounding", fix: "Keep your chest up and your back flat"});
const pushUp = {
  work: ["chest", "triceps", "shoulders"], down: true, say: ["Lower your chest", "Push up"], trail: "chest", ...LYING,
  a: {...straight(17.7), hand: [43, 5, 25], elbow: [-1, 0.2, 0.7]},
  b: {...straight(0.4), hand: [43, 5, 25], elbow: [-1, 0.3, 0.7]},
  wrong: {a: {hip: [-3, 29], lean: 50}, b: {hip: [0, 12], lean: 78}, spot: "hips", view: "side", text: "Your hips are dropping", fix: "Tighten your stomach and glutes"},
  props: () => mat(-95, 75)
};
const press = {
  work: ["chest", "triceps"], down: true, say: ["Lower to your chest", "Press up"], trail: "hands",
  wrong: {b: {hand: [-54, 68, 38], elbow: [-0.6, -0.5, 1.6]}, spot: "elbowR", view: "front", text: "Elbows are too wide", fix: "Tuck your elbows to about 45 degrees"}
};
const overhead = {
  work: ["shoulders", "triceps"], say: ["Press straight up", "Lower slowly"], trail: "hands",
  a: {...STAND, hand: [13, 142, 25], elbow: [0.6, -1, 0.3]},
  b: {...STAND, hand: [1, 192, 25], elbow: [0.6, -0.6, 0.6]},
  via: {hand: [16, 167, 25], head: -7},
  wrong: {a: {hip: [7, 89], lean: -14, bend: -16}, b: {hip: [8, 89], lean: -18, bend: -26, hand: [-14, 188, 25]}, spot: "back", view: "side", text: "Your lower back is arching", fix: "Squeeze your glutes and brace your stomach"}
};
const row = {
  work: ["back", "biceps"], say: ["Pull to your lower ribs", "Lower slowly"], trail: "hands",
  a: {...STAND, hip: [-24, 81], lean: 62, head: -18, hand: [18, 48, 26], elbow: [-1, 0.6, 0.4]},
  b: {...STAND, hip: [-24, 81], lean: 60, head: -18, hand: [4, 80, 26], elbow: [-1, 0.9, 0.4]},
  wrong: {...roundBack(62), a: {bend: 52, head: 10}, b: {bend: 52, head: 10}}
};
const curl = {
  work: ["biceps"], say: ["Curl up", "Lower slowly"], trail: "hands",
  a: {...STAND, arm: [6, 7, 15, 5]},
  b: {...STAND, arm: [6, 7, 148, 4]},
  wrong: {b: {hip: [8, 89], lean: -17, bend: -16, arm: [34, 7, 150, 4]}, spot: "elbowR", text: "You are swinging the weight", fix: "Keep your elbows by your sides. Use less weight"}
};
const raise = {
  work: ["shoulders"], say: ["Lift to shoulder height", "Lower slowly"], trail: "hands", view: "front",
  a: {...STAND, lean: 4, arm: [4, 9, 8, 5]},
  b: {...STAND, lean: 4, arm: [12, 84, 16, 79]},
  wrong: {b: {arm: [8, 122, 8, 128], hip: [2, 90], lean: -6}, spot: "shoulderR", text: "Your arms go too high", fix: "Stop when your hands reach shoulder height"}
};
const lunge = {
  work: ["quads", "glutes"], down: true, say: ["Step back and down", "Push through your front foot"], trail: "pelvis",
  a: {...STAND, footL: [0, 8, -11], toeL: 0, kneeL: [1, 0, 0], arm: HANG},
  b: {...STAND, hip: [-37, 50], lean: 7, footL: [-80, 17, -11], toeL: -58, kneeL: [0.5, -1, 0], arm: HANG},
  via: {footL: [-42, 22, -11], toeL: -42},
  wrong: {b: {hip: [-9, 47], lean: 22, footL: [-60, 17, -11]}, spot: "kneeR", text: "Your front knee goes too far", fix: "Take a longer step and keep your shin upright"}
};
const calf = {
  work: ["calves"], say: ["Rise onto your toes", "Lower your heels"], trail: "ankleR",
  a: {...STAND, foot: [0, 8, 9], toe: 0, arm: HANG},
  b: {...STAND, hip: [4, 100], foot: [4, 18, 9], toe: -46, arm: HANG},
  wrong: {b: {hip: [-12, 88], foot: [2, 13, 9], toe: -20, lean: 12}, spot: "kneeR", text: "You are bending your knees", fix: "Keep your legs straight and go all the way up"}
};
const deepCalf = {
  ...calf,
  a: {...STAND, hip: [1, 100], foot: [0, 18, 9], toe: 22},
  b: {...STAND, hip: [4, 113], foot: [4, 31, 9], toe: -42},
  wrong: {a: {hip: [2, 104], foot: [1, 22, 9], toe: 0}, b: {hip: [2, 105.5], foot: [2, 23.5, 9], toe: -10}, spot: "ankleR", text: "Your heels barely move", fix: "Lower your heels fully, then rise all the way"}
};
const bent = {
  hip: [-24, 81], lean: 64, foot: [0, 8, 11], head: -18
};

export const MOVES = {
  "barbell-squat": {
    ...squat,
    a: {hip: [0, 90], lean: 6, foot: [0, 8, 17], toeOut: 18, grip: [-7, 1, 36], elbow: [-0.6, -1, 0.1]},
    b: {hip: [-27, 44], lean: 44, head: -20, foot: [0, 8, 17], toeOut: 18, knee: [1, 0.1, 0.35], grip: [-7, 1, 36], elbow: [-0.6, -1, 0.1]},
    wrong: {b: {bend: 48, lean: 54, head: 6}, spot: "back", text: "Your back is rounding", fix: "Keep your chest up and brace your stomach"},
    props: j => barbell(add(add(j.chest, j.front, -8), j.up, 2))
  },
  "leg-press": {
    front: [52, 28], work: ["quads", "glutes"], down: true, say: ["Bend your knees to 90 degrees", "Push with your heels"], trail: "ankleR",
    a: {hip: [0, 26], lean: -42, foot: [52, 80, 15], knee: [-0.3, 1, 0.2], toe: 135, hand: [6, 36, 25], head: 14},
    b: {hip: [0, 26], lean: -42, foot: [38, 66, 15], knee: [-0.3, 1, 0.4], toe: 135, hand: [6, 36, 25], head: 14},
    wrong: {a: {foot: [58, 84.6, 15]}, b: {hip: [6, 34], bend: 34, foot: [26, 54, 15]}, spot: "hips", text: "Your hips lift off the seat", fix: "Stop before your lower back leaves the pad"},
    props: j => {
      const [low, high] = [add(j.pelvis, j.frontLow, -13), add(j.skull, j.front, -14)];
      const plate = add(mix(j.ankleR, j.ankleL, 0.5), [0.7, 0.7, 0], 11);
      return [
        ...[24, -24].flatMap(z => [rod([34, 30, z], [90, 86, z], 2, "metal"), rod([90, 86, z], [90, 2, z], 2, "metal"), rod([34, 30, z], [34, 2, z], 2, "metal")]),
        board(add(low, [4, -5, 0]), high, 6, 15), box(-6, 16, 8, 14, 15),
        board(add(plate, [9, -9, 0]), add(plate, [-17, 17, 0]), 4, 22, "iron"),
        rod(add(plate, [1, -1, -40]), add(plate, [1, -1, 40]), 1.6),
        ...[33, -33].flatMap(z => [{disc: add(plate, [1, -1, z]), r: 17, width: 4, tone: "bag"}, {disc: add(plate, [1, -1, z * 1.14]), r: 13, width: 3.4, tone: "mat"}]),
        ...["handR", "handL"].flatMap(hand => [rod(add(j[hand], [-4, 0, 0]), add(j[hand], [6, 0, 0]), 1.8, "iron"), rod(add(j[hand], [-4, 0, 0]), [j[hand][0] - 4, 9, j[hand][2]], 1.5)])
      ];
    }
  },
  "goblet-squat": {
    ...squat,
    a: {hip: [0, 90], foot: [0, 8, 18], toeOut: 22, grip: [19, -6, 5], elbow: [0.1, -1, 0.35]},
    b: {hip: [-23, 41], lean: 30, head: -14, foot: [0, 8, 18], toeOut: 22, knee: [1, 0.1, 0.5], grip: [19, -6, 5], elbow: [0.1, -1, 0.2]},
    wrong: {b: {lean: 56, bend: 34, head: 4}, spot: "back", text: "Your chest is falling forward", fix: "Keep the dumbbell against your chest, look ahead"},
    props: j => oneBell(j, [0.05, 1, 0], 6)
  },
  "sumo-squat": {
    ...squat, view: "front", say: ["Go straight down", "Push the floor away"],
    a: {hip: [0, 85], foot: [0, 8, 33], toeOut: 42, knee: [0.7, 0, 0.8], arm: [18, -12, 18, -13]},
    b: {hip: [-9, 47], lean: 16, head: -8, foot: [0, 8, 33], toeOut: 42, knee: [0.7, 0, 0.9], arm: [10, -12, 10, -13]},
    wrong: {b: {knee: [1, 0, -0.25]}, spot: "kneeR", text: "Your knees fall inward", fix: "Push your knees out, in line with your toes"},
    props: j => oneBell(j, [0, 1, 0], 9)
  },
  "bodyweight-squat": {
    ...squat,
    a: {hip: [0, 90], foot: [0, 8, 16], toeOut: 16, arm: [8, 6, 14, 2]},
    b: {hip: [-28, 44], lean: 36, head: -16, foot: [0, 8, 16], toeOut: 16, knee: [1, 0.1, 0.35], arm: [84, 2, 88, -2]},
    wrong: {b: {hip: [-6, 46], lean: 24, foot: [4, 20, 16], toe: -38}, spot: "ankleR", text: "Your heels come off the floor", fix: "Sit back more and keep your whole foot down"}
  },
  "wall-sit": {
    work: ["quads", "glutes"], hold: true, say: ["Hold. Push your back into the wall"],
    a: {hip: [0, 51], foot: [42, 8, 12], knee: [1, 1, 0], arm: [4, 14, 8, 8]},
    wrong: {a: {hip: [0, 72], foot: [30, 8, 12]}, spot: "hips", text: "You are sitting too high", fix: "Slide down until your knees are at 90 degrees"},
    props: () => wall(-11, -7)
  },
  "leg-extension": {
    work: ["quads"], say: ["Straighten your legs", "Lower slowly"], trail: "ankleR",
    a: {hip: [0, 64], lean: -10, leg: [88, 5, -4, 3], hand: [4, 58, 24]},
    b: {hip: [0, 64], lean: -10, leg: [89, 5, 82, 3], hand: [4, 58, 24]},
    wrong: {b: {hip: [4, 71], lean: -24, leg: [88, 5, 82, 3], hand: [2, 60, 24]}, spot: "hips", text: "Your hips lift off the seat", fix: "Hold the handles and use less weight"},
    props: j => [
      ...machineSeat(j, 54), box(24, 34, 48, 54, 15), ...shinPad(j),
      rod([28, 60, 23], add(j.ankleR, [0, 0, 12]), 2, "wall"), rod([28, 60, 23], [28, 2, 23], 2.4, "wall"), rod([28, 60, 20], [28, 60, 26], 4, "iron"), rod([-14, 2, 23], [30, 2, 23], 2.2, "wall"),
      ...["handR", "handL"].flatMap(hand => [rod(add(j[hand], [-5, 0, 0]), add(j[hand], [5, 0, 0]), 1.7, "iron"), rod(add(j[hand], [-5, 0, 0]), [j[hand][0] - 5, 50, j[hand][2] * 0.6], 1.3)])
    ]
  },

  "romanian-deadlift": {...hinge, props: j => barbell(j.hands), wrong: roundBack()},
  deadlift: {
    work: ["glutes", "hams", "back"], say: ["Push the floor away", "Hips back first, then bend your knees"], trail: "hands",
    a: {hip: [-33, 54], lean: 59, head: -16, foot: [0, 8, 12], hang: [11.5, 22]},
    b: {hip: [0, 90], lean: 1, head: 0, foot: [0, 8, 12], hang: [9.5, 22]},
    // The knees go back first, so the bar can pass them close to the legs.
    via: {hip: [-30, 77], lean: 50, hang: [11, 22]},
    wrong: {a: {hip: [-26, 63], bend: 62, lean: 70, head: 12}, spot: "back", text: "Your back is rounding", fix: "Lift your chest and pull your shoulders back first"},
    props: j => barbell(j.hands, 21)
  },
  "dumbbell-romanian-deadlift": {...hinge, a: {...hinge.a, hang: [16.5, 19]}, b: {...hinge.b, hang: [9, 20]}, via: {hang: [14.5, 19]}, props: j => dumbbells(j, "z"), wrong: roundBack()},
  "hip-thrust": {
    work: ["glutes", "hams"], say: ["Push your hips up and squeeze", "Lower slowly"], trail: "pelvis",
    a: {hip: [-10, 25], lean: -58, head: 34, foot: [41, 8, 14], knee: [0.4, 1, 0.1], hand: [-1, 38, 27], elbow: [-0.2, -0.4, 1]},
    b: {hip: [0, 52], lean: -90, head: 42, foot: [41, 8, 14], knee: [0.4, 1, 0.1], hand: [0, 67, 27], elbow: [-0.2, -0.4, 1]},
    wrong: {b: {hip: [2, 60], bend: -46, lean: -96, head: 10, hand: [1, 74, 27]}, spot: "back", text: "Your lower back is arching", fix: "Tuck your chin and stop when your body is flat"},
    props: j => [...bench(-82, -40, 43, 30), ...barbell(add(j.pelvis, j.frontLow, 16), 18), rod(add(add(j.pelvis, j.frontLow, 16), [0, 0, -17]), add(add(j.pelvis, j.frontLow, 16), [0, 0, 17]), 4.2, "pad")]
  },
  "glute-bridge": {
    work: ["glutes", "hams"], say: ["Lift your hips and squeeze", "Lower slowly"], trail: "pelvis", ...LYING,
    a: {...FLOOR, hand: [4, 6.5, 27]},
    b: {...FLOOR, hip: [-8, 38], lean: -122, head: 38, hand: [4, 6.5, 27]},
    wrong: {b: {hip: [-6, 27], lean: -110, head: 20, foot: [56, 8, 12]}, spot: "ankleR", text: "Your feet are too far away", fix: "Bring your heels closer to your hips"},
    props: () => mat(-82, 62)
  },
  "single-leg-glute-bridge": {
    work: ["glutes", "hams"], say: ["Lift your hips and squeeze", "Lower slowly"], trail: "pelvis", ...LYING,
    a: {...FLOOR, hand: [4, 6.5, 27], legL: [128, 0, 122, 0], toeL: 110},
    b: {...FLOOR, hip: [-8, 38], lean: -122, head: 38, hand: [4, 6.5, 27], legL: [118, 0, 116, 0], toeL: 105},
    wrong: {b: {hip: [-3, 22], lean: -104, head: 14, legL: [98, 0, 92, 0]}, spot: "hips", text: "Your hips stay low", fix: "Push through your heel until your body is straight"},
    props: () => mat(-82, 62)
  },
  "backpack-good-morning": {
    ...hinge, trail: "chest",
    a: {...STAND, lean: 2, grip: [23, -16, 3], elbow: [0.2, -1, 0.7]},
    b: {...STAND, hip: [-25, 84], lean: 68, head: -18, grip: [23, -16, 3], elbow: [-0.4, -0.6, 0.8]},
    wrong: roundBack(70),
    props: j => tiltedBag(j, 20)
  },
  "leg-curl": {
    work: ["hams"], say: ["Pull your heels to your hips", "Return slowly"], trail: "ankleR",
    a: {hip: [0, 57], lean: 90, head: -14, leg: [-90, 5, -91, 3], hand: [66, 38, 20], elbow: [0, -0.4, 1]},
    b: {hip: [0, 57], lean: 90, head: -14, leg: [-88, 5, -196, 3], hand: [66, 38, 20], elbow: [0, -0.4, 1]},
    wrong: {b: {hip: [2, 69], lean: 104, leg: [-70, 5, -176, 3]}, spot: "hips", text: "Your hips lift off the pad", fix: "Press your hips down and use less weight"},
    props: j => [...bench(-26, 78, 47, 15), rod([-42, 57, 22], [-42, 6, 22], 2), rod(add(j.kneeR, [0, 0, 12]), add(j.ankleR, [0, 0, 12]), 1.6), ...heelPad(j)]
  },

  "bench-press": {
    ...press,
    a: {...BENCH, hand: [-46, 109, 30], elbow: [0.5, -0.6, 0.9]},
    b: {...BENCH, hand: [-36, 68, 33], elbow: [0.6, -1, 0.75]},
    props: j => [...bench(-78, 14, 45), ...barbell(j.hands)]
  },
  "dumbbell-bench-press": {
    ...press,
    a: {...BENCH, hand: [-46, 110, 22], elbow: [0.5, -0.6, 0.9]},
    b: {...BENCH, hand: [-38, 68, 38], elbow: [0.6, -1, 0.8]},
    props: j => [...bench(-78, 14, 45), ...dumbbells(j)]
  },
  "incline-dumbbell-press": {
    ...press, work: ["chest", "shoulders", "triceps"],
    a: {...BENCH, hip: [0, 52], lean: -60, hand: [-36, 129, 22], elbow: [0.7, -0.5, 0.9]},
    b: {...BENCH, hip: [0, 52], lean: -60, hand: [-26, 86, 38], elbow: [0.6, -1, 0.8]},
    wrong: {b: {bend: -34, hip: [6, 56], hand: [-34, 92, 38]}, spot: "back", text: "Your back is arching off the bench", fix: "Keep your back and hips on the bench"},
    props: j => [box(-8, 24, 35, 41, 14), board([-6, 38], [-66, 73], 6, 14), rod([8, 0, 0], [8, 35, 0], 3), rod([-44, 0, 0], [-44, 58, 0], 3), ...dumbbells(j)]
  },
  "chest-press": {
    work: ["chest", "triceps"], say: ["Push forward", "Come back slowly"], trail: "hands",
    a: {...SEAT, lean: -8, hand: [12, 88, 30], elbow: [-0.8, -0.35, 0.9]},
    b: {...SEAT, lean: -8, hand: [45, 91, 25], elbow: [-0.3, -0.5, 1]},
    wrong: {a: {elbow: [-0.8, 0.5, 1.2], hand: [12, 100, 30]}, b: {lean: 12, bend: 24, hand: [56, 98, 25], elbow: [-0.3, 0.4, 1]}, spot: "shoulderR", text: "Your shoulders roll forward", fix: "Keep your back on the pad and shoulders down"},
    props: j => [...machineSeat(j, 43), ...pressArms(j, [-26, 128])]
  },
  "dumbbell-floor-press": {
    ...press, ...LYING, say: ["Lower until your elbows touch", "Press up"],
    a: {...FLOOR, hand: [-46, 66, 22], elbow: [0.6, -0.5, 0.8]},
    b: {...FLOOR, hand: [-30, 35, 37], elbow: [0.7, -1, 0.75]},
    wrong: {b: {hand: [-50, 34, 46], elbow: [-0.1, -1, 1.5]}, spot: "elbowR", view: "front", text: "Elbows are too wide", fix: "Tuck your elbows to about 45 degrees"},
    props: j => [...mat(-82, 62), ...dumbbells(j)]
  },
  "push-up": pushUp,
  "incline-push-up": {
    ...pushUp, side: [16, 10], front: [62, 16],
    a: {...straight(32.9), hand: [57, 48, 24], elbow: [-1, -0.2, 0.7]},
    b: {...straight(20.2), hand: [57, 48, 24], elbow: [-1, -0.2, 0.7]},
    wrong: {a: {hip: [-8, 48], lean: 38}, b: {hip: [-1, 35], lean: 53}, spot: "hips", text: "Your hips are dropping", fix: "Keep one straight line from head to heels"},
    props: () => seatBox(48, 88, 43, 34)
  },
  "knee-push-up": {
    ...pushUp,
    a: {...onKnees(35), hand: [44, 5.5, 25], elbow: [-1, 0.2, 0.7]},
    b: {...onKnees(8), hand: [44, 5.5, 25], elbow: [-1, 0.3, 0.7]},
    wrong: {a: {hip: [-4, 46], lean: 74, leg: [-62, 3, -110, 3]}, b: {hip: [-2, 36], lean: 103, leg: [-58, 3, -110, 3]}, spot: "hips", text: "Your hips stay up", fix: "Keep one straight line from head to knees"}
  },

  "overhead-press": {...overhead, props: j => barbell(j.hands, 17)},
  "dumbbell-shoulder-press": {
    ...overhead, view: "front",
    a: {...STAND, hand: [3, 152, 35], elbow: [0.35, -1, 0.7]},
    b: {...STAND, hand: [1, 193, 21], elbow: [0.4, -0.5, 1]},
    props: j => dumbbells(j)
  },
  "shoulder-press-machine": {
    ...overhead, via: undefined,
    a: {...SEAT, lean: -5, hand: [8, 108, 33], elbow: [0.4, -1, 0.5]},
    b: {...SEAT, lean: -5, hand: [3, 152, 28], elbow: [0.4, -0.5, 1]},
    wrong: {a: {bend: -28, hip: [8, 52], lean: -14}, b: {bend: -34, hip: [10, 52], lean: -16}, spot: "back", text: "Your back leaves the pad", fix: "Press your back into the seat, use less weight"},
    props: j => [...machineSeat(j, 43), ...pressArms(j, [-34, 118])]
  },
  "pike-push-up": {
    work: ["shoulders", "triceps"], down: true, say: ["Lower your head in front of your hands", "Push back up"], trail: "chest", ...LYING,
    a: {hip: [-12, 91], lean: 146, head: 6, foot: [-45, 17, 10], toe: -52, hand: [45, 5, 22], elbow: [-0.7, 0.3, 0.8]},
    b: {hip: [17, 69], lean: 134, head: 10, foot: [-45, 17, 10], toe: -52, hand: [45, 5, 22], elbow: [-0.8, 0.4, 0.8]},
    wrong: {a: {hip: [2, 66], lean: 108, foot: [-64, 16, 10]}, b: {hip: [6, 46], lean: 112, foot: [-64, 16, 10]}, spot: "hips", text: "Your hips are too low", fix: "Walk your feet in and lift your hips high"},
    props: () => mat(-62, 72)
  },
  "backpack-overhead-press": {
    ...overhead,
    a: {...STAND, hand: [23, 138, 15], elbow: [0.5, -1, 0.5]},
    b: {...STAND, hand: [2, 191, 15], elbow: [0.6, -0.5, 1]},
    via: {hand: [29, 166, 15], head: -5},
    props: j => bag(add(j.hands, [2, 10, 0]), 24, 20)
  },

  "barbell-row": {...row, props: j => barbell(j.hands)},
  "cable-row": {
    work: ["back", "biceps"], say: ["Pull your elbows back", "Return slowly"], trail: "hands",
    a: {hip: [0, 45], lean: 12, foot: [66, 30, 12], toe: 76, knee: [0, 1, 0.1], hand: [62, 76, 7], elbow: [-0.2, -1, 0.3]},
    b: {hip: [0, 45], lean: -4, foot: [66, 30, 12], toe: 76, knee: [0, 1, 0.1], hand: [14, 68, 9], elbow: [-1, -0.4, 0.15]},
    wrong: {a: {bend: 40, lean: 24}, b: {lean: -34, hand: [-8, 64, 9]}, spot: "back", text: "You are swinging your back", fix: "Sit tall. Only your arms and shoulder blades move"},
    props: j => [...bench(-18, 24, 36, 15), ...cable(j, [112, 72], 150), board([81, 14], [78, 50], 3, 22, "iron"), rod(add(j.handR, [0, 5, 1]), add(j.handR, [0, -5, 1]), 1.5), rod(add(j.handL, [0, 5, -1]), add(j.handL, [0, -5, -1]), 1.5)]
  },
  "dumbbell-row": {
    work: ["back", "biceps"], say: ["Pull your elbow to your hip", "Lower slowly"], trail: "handR",
    a: {hip: [-24, 80], lean: 68, head: -18, foot: [-36, 8, 13], footL: [4, 8, -11], hand: [20, 45, 20], elbow: [-1, 0.6, 0.2], handL: [32, 50, -19], elbowL: [-0.3, 0, -1]},
    b: {hip: [-24, 80], lean: 68, head: -18, foot: [-36, 8, 13], footL: [4, 8, -11], hand: [-3, 80, 20], elbow: [-1, 0.9, 0.15], handL: [32, 50, -19], elbowL: [-0.3, 0, -1]},
    wrong: {a: {bend: 50, head: 8}, b: {bend: 50, head: 8}, spot: "back", text: "Your back is rounding", fix: "Keep your back flat like a table"},
    props: j => [{...box(12, 74, 40, 46, 13), z: [-34, -6]}, rod([26, 0, -20], [26, 40, -20], 2.4), rod([66, 0, -20], [66, 40, -20], 2.4), ...dumbbells(j, "x", ["handR"])]
  },
  "backpack-row": {
    ...row,
    a: {...row.a, hand: [18, 48, 7]},
    b: {...row.b, hand: [18, 78, 9]},
    props: j => bag(add(j.hands, [0, -18, 0]), 28, 18)
  },
  "towel-row": {
    work: ["back", "biceps"], say: ["Pull your chest to the post", "Lean back slowly"], trail: "chest",
    a: {hip: [-9, 80], lean: -28, foot: [30, 8, 11], toe: 8, hand: [22, 108, 8], elbow: [-0.6, -1, 0.3]},
    b: {hip: [13, 88], lean: -12, foot: [30, 8, 11], toe: 2, hand: [25, 112, 13], elbow: [-1, -0.4, 0.4]},
    wrong: {a: {hip: [-22, 62], lean: 2}, b: {hip: [-10, 70], lean: 8}, spot: "hips", text: "Your hips are dropping", fix: "Keep your body straight like a board"},
    props: j => [rod([66, 0, 0], [66, 168, 0], 6, "wood"), ...["handR", "handL"].map((hand, i) => rod(j[hand], [66, 110, i ? -7 : 7], 1.7, "cloth"))]
  },

  "lat-pulldown": {
    work: ["back", "biceps"], say: ["Pull the bar to your chest", "Let it rise slowly"], trail: "hands",
    a: {...SEAT, lean: -8, hand: [7, 150, 34], elbow: [-0.2, -0.4, 1]},
    b: {...SEAT, lean: -14, hand: [8, 104, 36], elbow: [-0.6, -1, 0.4]},
    wrong: {b: {lean: -31, hand: [0, 98, 36]}, spot: "back", text: "You are swinging back", fix: "Lean back only a little and use less weight"},
    props: j => [...machineSeat(j, 43, false), box(26, 38, 60, 67, 17), rod([34, 0, 0], [34, 60, 0], 2.4), rod(add(j.handR, [0, 0, 10]), add(j.handL, [0, 0, -10]), 1.6), rod(j.hands, [8, 206, 0], 0.8), box(-34, 20, 206, 212, 6, "wall"), box(-44, -30, 0, 212, 14, "wall")]
  },
  "pull-up": {
    work: ["back", "biceps"], say: ["Pull until your chin is over the bar", "Lower all the way"], trail: "chest",
    a: {hip: [-7, 111.7], lean: 3, leg: [4, 3, -24, 2], toe: -50, hand: [0, 214, 31], elbow: [0.1, -0.4, 1]},
    b: {hip: [-22.5, 154], lean: 4, leg: [8, 3, -30, 2], toe: -50, head: -6, hand: [0, 214, 31], elbow: [-0.4, -1, 0.5]},
    via: {hip: [-21, 132.5]},
    wrong: {b: {hip: [-14, 132], lean: -8, leg: [70, 3, -14, 2]}, spot: "kneeR", text: "You are kicking with your legs", fix: "Hang still, then pull with your back"},
    props: () => highBar(214)
  },
  "dumbbell-pullover": {
    work: ["back", "chest"], down: true, say: ["Lower behind your head", "Pull back over your chest"], trail: "hands", ...LYING, front: [58, 24],
    a: {...FLOOR, hand: [-46, 64, 5], elbow: [0.1, 0, 1]},
    b: {...FLOOR, hand: [-98, 26, 5], elbow: [0.1, 0.4, 1]},
    via: {hand: [-86, 48, 5]},
    wrong: {b: {bend: -34, hip: [2, 13], lean: -88, hand: [-96, 34, 5]}, spot: "back", text: "Your back lifts off the floor", fix: "Press your lower back down, go less deep"},
    props: j => [...mat(-104, 62), ...oneBell(j, [0, 0, 1])]
  },
  "superman-pull": {
    work: ["back", "glutes"], say: ["Lift your chest, pull your elbows in", "Reach forward slowly"], trail: "handR", ...LYING,
    a: {...PRONE, hand: [101, 14, 20], elbow: [0, 0.2, 1]},
    b: {...PRONE, lean: 72, bend: -30, head: 2, leg: [-99, 4, -101, 3], hand: [53, 31, 40], elbow: [-1, 0.1, 0.6]},
    wrong: {b: {head: -50, lean: 72, bend: -30}, spot: "skull", text: "You are bending your neck back", fix: "Look at the floor and keep your neck long"},
    props: () => mat(-95, 108)
  },
  "reverse-snow-angel": {
    work: ["back", "shoulders"], say: ["Sweep your arms to your hips", "Sweep back over your head"], trail: "handR", side: [28, 34], front: [64, 38],
    a: {...PRONE, lean: 79, bend: -17, head: 0, arm: [94, 14, 94, 10]},
    b: {...PRONE, lean: 79, bend: -17, head: 0, arm: [94, 164, 94, 172]},
    wrong: {a: {arm: [86, 14, 86, 10], lean: 87, bend: 0, head: -14}, b: {arm: [80, 164, 84, 172], lean: 87, bend: 0, head: -14}, spot: "handR", text: "Your hands rest on the floor", fix: "Keep your hands and chest off the floor"},
    props: () => mat(-95, 112, 60)
  },

  "dumbbell-lunge": {...lunge, props: j => dumbbells(j, "x")},
  "bulgarian-split-squat": {
    ...lunge, via: undefined, say: ["Go straight down", "Push through your front foot"],
    a: {hip: [-9, 84], lean: 6, foot: [4, 8, 10], footL: [-80, 54.6, -10], toeL: -160, kneeL: [0.7, -1, 0], arm: HANG},
    b: {hip: [-31, 52], lean: 14, head: -8, foot: [4, 8, 10], footL: [-80, 54.6, -10], toeL: -160, kneeL: [0.5, -1, 0], arm: [4, 9, 6, 3]},
    wrong: {b: {hip: [-6, 48], lean: 34, bend: 20}, spot: "kneeR", text: "Your front foot is too close", fix: "Move it forward so your shin stays upright"},
    props: () => seatBox(-108, -70, 41)
  },
  "reverse-lunge": lunge,
  "step-up": {
    work: ["quads", "glutes"], say: ["Push up with the top leg", "Step down slowly"], trail: "pelvis",
    a: {hip: [2, 86], lean: 14, head: -8, foot: [32, 41, 10], footL: [-8, 8, -11], toeL: 0, arm: [14, 8, 40, 4], armL: [-16, 8, 14, 4]},
    b: {hip: [30, 123], lean: 0, head: 0, foot: [32, 41, 10], footL: [4, 60, -11], toeL: -40, arm: [-14, 8, 16, 4], armL: [18, 8, 50, 4]},
    via: {footL: [-17, 38, -11], toeL: -44},
    wrong: {a: {lean: 46, bend: 26}, b: {hip: [18, 108], lean: 34, bend: 20, footL: [2, 40, -11]}, spot: "back", text: "You are leaning and jumping up", fix: "Stay tall and push with the leg on the step"},
    props: () => step(14, 62, 33)
  },

  "pec-deck": {
    work: ["chest"], say: ["Bring your hands together", "Open slowly"], trail: "hands", view: "front",
    a: {...SEAT, lean: -4, arm: [86, 82, 88, 58]},
    b: {...SEAT, lean: -4, arm: [84, 8, 86, -40]},
    wrong: {a: {arm: [80, 108, 86, 100]}, spot: "shoulderR", text: "Your arms go too far back", fix: "Stop when your hands are level with your chest"},
    props: j => [...machineSeat(j, 43), ...["handR", "handL"].flatMap(hand => [rod(add(j[hand], [0, -9, 0]), add(j[hand], [0, 9, 0]), 2, "iron"), rod(add(j[hand], [0, 9, 0]), [-14, 126, hand === "handR" ? 16 : -16], 1.9, "wall")])]
  },
  "dumbbell-fly": {
    work: ["chest"], down: true, say: ["Open your arms slowly", "Squeeze your chest to close"], trail: "handR", view: "front", ...LYING,
    a: {...FLOOR, arm: [178, 12, 180, -14]},
    b: {...FLOOR, arm: [176, 80, 178, 60]},
    wrong: {b: {arm: [178, 86, 178, 88]}, spot: "elbowR", text: "Your arms are fully straight", fix: "Keep a small bend in your elbows"},
    props: j => [...mat(-82, 62), ...dumbbells(j, "x")]
  },
  "wide-push-up": {
    ...pushUp, work: ["chest", "shoulders"], view: "front",
    a: {...straight(15.7), hand: [43, 5, 40], elbow: [-0.6, 0.1, 1]},
    b: {...straight(0.4), hand: [43, 5, 42], elbow: [-0.5, 0.5, 1]}
  },
  "wall-push-up": {
    ...pushUp, side: [16, 8], front: [60, 10], say: ["Bring your chest to the wall", "Push away"],
    a: {...straight(77, [0, 9]), toe: -4, hand: [80, 126, 24], elbow: [-0.6, -1, 0.6], head: 0},
    b: {...straight(64.5, [0, 11]), toe: -16, hand: [80, 126, 24], elbow: [-0.7, -1, 0.7], head: 0},
    wrong: {a: {hip: [28, 85], lean: 4}, b: {hip: [54, 73], lean: 12, bend: -10}, spot: "hips", text: "Your hips go first", fix: "Move your whole body as one straight line"},
    props: () => wall(84)
  },

  "lateral-raise": {...raise, props: j => dumbbells(j, "x")},
  "face-pull": {
    work: ["shoulders", "back"], say: ["Pull to your face, elbows high", "Return slowly"], trail: "hands",
    a: {...STAND, lean: -4, foot: [6, 8, 12], hand: [50, 148, 6], elbow: [0, 0, 1]},
    b: {...STAND, lean: -5, foot: [6, 8, 12], hand: [15, 158, 24], elbow: [-0.5, 0, 1]},
    wrong: {b: {hand: [14, 126, 16], elbow: [-0.8, -1, 0.3]}, spot: "elbowR", text: "Your elbows are low", fix: "Keep your elbows at shoulder height"},
    props: j => [...cable(j, [116, 158], 205, [26 + j.hands[0], 156, 0]), ...["handR", "handL"].map(hand => rod(j[hand], [26 + j.hands[0], 156, 0], 1.4, "cloth"))]
  },
  "rear-delt-fly": {
    work: ["shoulders", "back"], say: ["Open your arms wide", "Lower slowly"], trail: "handR", view: "front",
    a: {...bent, arm: [7, 4, 7, -10]},
    b: {...bent, arm: [-2, 80, 0, 72]},
    wrong: {a: {bend: 50, head: 8}, b: {bend: 40, lean: 36, head: 0}, spot: "back", view: "side", text: "You are standing up to swing", fix: "Stay bent forward with a flat back"},
    props: j => dumbbells(j, "x")
  },
  "bottle-lateral-raise": {...raise, props: bottles},
  "prone-y-raise": {
    work: ["shoulders", "back"], say: ["Lift your arms in a Y", "Lower slowly"], trail: "handR", ...LYING,
    a: {...PRONE, arm: [92, 30, 92, 28]},
    b: {...PRONE, lean: 76, bend: -24, head: 0, arm: [111, 30, 112, 28]},
    wrong: {b: {head: -50, lean: 76, bend: -24}, spot: "skull", text: "You are bending your neck back", fix: "Look at the floor and keep your neck long"},
    props: () => mat(-95, 106, 48)
  },

  "barbell-curl": {...curl, props: j => barbell(j.hands, 15)},
  "dumbbell-curl": {...curl, a: {...STAND, arm: [5, 12, 12, 13]}, b: {...STAND, arm: [6, 11, 146, 6]}, props: j => dumbbells(j)},
  "hammer-curl": {...curl, props: j => dumbbells(j, "in")},
  "cable-curl": {...curl, props: j => [...cable(j, [66, 8], 190), ...handle(j)]},
  "backpack-curl": {
    ...curl,
    a: {...STAND, arm: [15, -3, 26, -16]},
    b: {...STAND, arm: [6, -3, 138, -16]},
    props: j => bag(add(j.hands, [3, -19, 0]), 28, 17)
  },
  "towel-curl": {
    ...curl, say: ["Pull up, push back with your leg", "Let your leg win slowly"],
    a: {...STAND, foot: [25, 32, 7], footL: [-2, 8, -10], toe: 8, arm: [2, 0, 48, -20]},
    b: {...STAND, foot: [25, 58, 7], footL: [-2, 8, -10], toe: 8, arm: [4, 0, 112, -20]},
    wrong: {a: {lean: 30, bend: 40, arm: [10, 0, 30, -20]}, b: {lean: 24, bend: 36, arm: [10, 0, 80, -20]}, spot: "back", text: "Your back is rounding", fix: "Stand tall. Lean on a wall for balance"},
    props: j => ["handR", "handL"].map((hand, i) => rod(j[hand], add(j.ankleR, [5, -6, i ? -5 : 5]), 1.6, "cloth"))
  },

  "triceps-pushdown": {
    work: ["triceps"], say: ["Push all the way down", "Return slowly"], trail: "hands",
    a: {...STAND, lean: 9, arm: [2, 5, 112, 0]},
    b: {...STAND, lean: 9, arm: [0, 5, 10, 2]},
    wrong: {a: {arm: [48, 5, 128, 0]}, b: {lean: 26, arm: [22, 5, 12, 2]}, spot: "elbowR", text: "Your elbows move forward", fix: "Lock your elbows to your sides"},
    props: j => [...cable(j, [50, 196]), ...handle(j)]
  },
  "overhead-triceps-extension": {
    work: ["triceps"], say: ["Straighten your arms", "Lower behind your head"], trail: "hands",
    a: {...STAND, lean: 2, arm: [164, -4, 296, -22]},
    b: {...STAND, lean: 2, arm: [178, -4, 181, -16]},
    wrong: {a: {hip: [8, 89], lean: -14, bend: -22, arm: [150, 30, 290, -46]}, b: {hip: [8, 89], lean: -14, bend: -22, arm: [170, 26, 186, -44]}, spot: "elbowR", view: "front", text: "Your elbows open out", fix: "Keep your elbows close to your head"},
    props: j => oneBell(j, [0, 1, 0], 3.5)
  },
  "triceps-kickback": {
    work: ["triceps"], say: ["Straighten your arms back", "Lower slowly"], trail: "handR",
    a: {...bent, hip: [-20, 82], arm: [-66, 5, 8, 2]},
    b: {...bent, hip: [-20, 82], arm: [-68, 5, -74, 3]},
    wrong: {a: {arm: [-14, 5, 20, 2]}, b: {arm: [-30, 5, -52, 3]}, spot: "elbowR", text: "Your elbows drop", fix: "Keep your upper arms level with your back"},
    props: j => dumbbells(j, "in")
  },
  "knee-diamond-push-up": {
    ...pushUp, work: ["triceps", "chest"],
    a: {...onKnees(34), hand: [43, 5, 5], elbow: [-1, 0.2, 0.6]},
    b: {...onKnees(9), hand: [43, 5, 5], elbow: [-1, 0.3, 0.6]},
    wrong: {a: {hip: [-4, 46], lean: 74, leg: [-62, 3, -110, 3]}, b: {hip: [-2, 36], lean: 103, leg: [-58, 3, -110, 3]}, spot: "hips", text: "Your hips stay up", fix: "Keep one straight line from head to knees"}
  },
  "diamond-push-up": {
    ...pushUp, work: ["triceps", "chest"],
    a: {...straight(17), hand: [42, 5, 5], elbow: [-1, 0.2, 0.6]},
    b: {...straight(1.4), hand: [42, 5, 5], elbow: [-1, 0.3, 0.6]}
  },
  "chair-dip": {
    work: ["triceps", "shoulders"], down: true, say: ["Bend to 90 degrees, elbows back", "Push up"], trail: "chest",
    a: {hip: [2, 56], foot: [54, 8.6, 11], toe: 22, knee: [0.4, 1, 0.1], hand: [-14, 50, 21], elbow: [-1, 0.1, 0.1]},
    b: {hip: [4, 36.5], lean: 3, foot: [54, 8.6, 11], toe: 22, knee: [0.4, 1, 0.1], hand: [-14, 50, 21], elbow: [-1, 0.3, 0.1]},
    wrong: {b: {hip: [10, 20], lean: -2}, spot: "shoulderR", text: "You are going too low", fix: "Stop when your elbows are at 90 degrees"},
    props: () => [...seatBox(-54, -10, 45, 26), ...wall(-62, -7, 120)]
  },

  "machine-calf-raise": {
    ...deepCalf,
    a: {...deepCalf.a, grip: [17, -3, 25], elbow: [0.4, -1, 0.3]},
    b: {...deepCalf.b, grip: [17, -3, 25], elbow: [0.4, -1, 0.3]},
    props: j => [...step(4, 32, 12), {...box(j.chest[0] - 12, j.chest[0] + 14, j.chest[1] + 8, j.chest[1] + 14, 0), z: [9, 25]}, {...box(j.chest[0] - 12, j.chest[0] + 14, j.chest[1] + 8, j.chest[1] + 14, 0), z: [-25, -9]}, box(46, 60, 0, 190, 16, "wall"), rod([j.chest[0] + 14, j.chest[1] + 11, 17], [48, j.chest[1] + 11, 12], 2), rod([j.chest[0] + 14, j.chest[1] + 11, -17], [48, j.chest[1] + 11, -12], 2)]
  },
  "dumbbell-calf-raise": {...calf, props: j => dumbbells(j, "x")},
  "calf-raise": {
    ...deepCalf,
    a: {...deepCalf.a, hand: [44, 128, 17], elbow: [-0.3, -1, 0.4]},
    b: {...deepCalf.b, hand: [44, 136, 17], elbow: [-0.3, -1, 0.4]},
    props: () => [...step(4, 34, 12), ...wall(49)]
  },

  plank: {
    work: ["abs", "shoulders"], hold: true, say: ["Hold. Tighten your stomach"], ...LYING,
    a: {...straight(6.3), arm: [0, 2, 88, -24]},
    wrong: {a: {hip: [0, 15], lean: 66, bend: -10}, spot: "hips", text: "Your hips are dropping", fix: "Tighten your stomach and glutes"},
    props: () => mat(-95, 88)
  },
  "cable-crunch": {
    work: ["abs"], say: ["Curl your chest down", "Come up slowly"], trail: "skull",
    a: {hip: [0, 52], lean: 8, leg: [4, 7, -88, 4], toe: -150, grip: [14, 15, 9], elbow: [0.4, -1, 0.4]},
    b: {hip: [-6, 51], lean: 54, bend: 64, head: 16, leg: [12, 7, -86, 4], toe: -150, grip: [14, 15, 9], elbow: [0.2, -1, 0.4]},
    wrong: {b: {hip: [-24, 41.5], lean: 58, bend: 6, leg: [41, 7, -93, 4], toe: -165}, spot: "hips", text: "You are sitting back", fix: "Keep your hips still and bend from your stomach"},
    props: j => [...mat(-50, 40), ...cable(j, [62, 200])]
  },
  "hanging-knee-raise": {
    work: ["abs"], say: ["Lift your knees to your chest", "Lower slowly"], trail: "kneeR",
    a: {hip: [-2, 111], leg: [3, 3, -8, 2], toe: -40, hand: [0, 214, 26], elbow: [0.1, -0.4, 1]},
    b: {hip: [4, 113], lean: -8, bend: 32, leg: [130, 4, 14, 2], toe: -20, hand: [0, 214, 26], elbow: [0.1, -0.4, 1]},
    wrong: {a: {hip: [-22, 114], lean: 18, leg: [-34, 3, -46, 2]}, b: {hip: [22, 115], lean: -28, leg: [62, 4, 26, 2]}, spot: "hips", text: "You are swinging", fix: "Stop between reps and move slowly"},
    props: () => highBar(214)
  },
  "dead-bug": {
    work: ["abs"], down: true, say: ["Reach out with opposite arm and leg", "Come back"], trail: "handR", ...LYING,
    a: {hip: [0, 11], lean: -90, leg: [176, 4, 92, 3], legL: [176, 4, 92, 3], arm: [180, 0, 180, 0], armL: [180, 0, 180, 0]},
    b: {hip: [0, 11], lean: -90, leg: [176, 4, 92, 3], legL: [102, 3, 97, 3], arm: [258, 4, 260, 4], armL: [180, 0, 180, 0]},
    wrong: {b: {bend: -34, hip: [2, 13], lean: -88}, spot: "back", text: "Your lower back lifts up", fix: "Press it into the floor and reach less far"},
    props: () => mat(-108, 90)
  },
  crunch: {
    work: ["abs"], say: ["Curl your shoulders up", "Lower slowly"], trail: "skull", ...LYING,
    a: {...FLOOR, head: 10, grip: [6, 20, 13], elbow: [-0.2, 0.3, 1]},
    b: {...FLOOR, lean: -68, bend: 48, head: 10, grip: [6, 20, 13], elbow: [-0.2, 0.3, 1]},
    wrong: {b: {lean: -78, bend: 26, head: 62, grip: [14, 18, 9], elbow: [0.6, 0.6, 0.5]}, spot: "skull", text: "You are pulling your neck", fix: "Cross your arms on your chest and look at the ceiling"},
    props: () => mat(-82, 62)
  },
  "side-plank": {
    work: ["abs", "shoulders"], hold: true, say: ["Hold. Keep your hips high"], view: "front", side: [28, 16], front: [80, 10],
    a: {hip: [0, 37], tilt: 73, foot: [0, 7, -74], footL: [2, 22, -78], arm: [0, 0, 90, 0], armL: [180, 0, 180, 0]},
    wrong: {a: {hip: [0, 27, -2], tilt: 65}, spot: "hips", text: "Your hips are dropping", fix: "Lift your hips into one straight line"},
    props: () => [box(-26, 44, -1.5, 0, 96, "mat")]
  }
};

// Shown when a workout is finished.
export const CHEER = {
  holds: ["fist in", "fist in"],
  work: ["shoulders", "biceps", "chest", "quads"],
  a: {...STAND, hip: [-3, 84], lean: 8, arm: [20, 14, 120, 0]},
  b: {...STAND, hip: [0, 108], foot: [-2, 26, 16], toe: -50, arm: [172, 34, 178, 24], head: -10}
};

// Standing at ease, for the map of the muscles.
// Between two sets: hands on the hips, deep breaths.
export const REST = {hold: true, holds: ["open body", "open body"], work: [], a: {...STAND, foot: [0, 8, 14], grip: [3, -33, 15], elbow: [-0.6, 0.1, 1], head: 4}};

export const POSE = {work: [], a: {...STAND, arm: [-2, 15, 10, 8]}};

function shinPad(joints) {
  const at = mix(joints.ankleR, joints.ankleL, 0.5);
  const knee = mix(joints.kneeR, joints.kneeL, 0.5);
  const [dx, dy] = [at[0] - knee[0], at[1] - knee[1]];
  const long = Math.hypot(dx, dy);
  return roller([at[0] - dx * 0.1 - dy / long * 9, at[1] - dy * 0.1 + dx / long * 9, 0]);
}

function heelPad(joints) {
  const at = mix(joints.ankleR, joints.ankleL, 0.5);
  const knee = mix(joints.kneeR, joints.kneeL, 0.5);
  const [dx, dy] = [at[0] - knee[0], at[1] - knee[1]];
  const long = Math.hypot(dx, dy);
  return roller([at[0] - dx * 0.06 + dy / long * 9, at[1] - dy * 0.06 - dx / long * 9, 0]);
}

// Two levers that hang from a beam behind the seat.
function pressArms(joints, [x, y]) {
  return [
    rod([x, 0, 0], [x, y, 0], 3, "wall"), rod([x, y, -40], [x, y, 40], 2.4, "wall"),
    ...[["handR", 1], ["handL", -1]].flatMap(([hand, side]) => {
      const end = add(joints[hand], [0, 0, side * 7]);
      return [rod(add(joints[hand], [0, 0, -side * 5]), end, 1.8), rod(end, [end[0] - 4, y - 8, side * 40], 1.9, "wall"), rod([end[0] - 4, y - 8, side * 40], [x, y, side * 40], 1.9, "wall")];
    })
  ];
}

// A bag held against the chest turns with the body.
function tiltedBag(joints, ahead) {
  const center = add(add(joints.chest, joints.front, ahead), joints.up, -15);
  return pack(center, joints.up, joints.front, 30);
}

// How to stand, sit or lie before the first rep.
const READY = {
  "barbell-squat": "Bar on your upper back, feet shoulder width", "leg-press": "Back flat on the pad, feet shoulder width", "goblet-squat": "One dumbbell at your chest, feet shoulder width",
  "sumo-squat": "Feet wide, toes out, dumbbell in both hands", "bodyweight-squat": "Feet shoulder width, toes slightly out", "wall-sit": "Back on the wall, feet two steps out", "leg-extension": "Back on the pad, roller on your shins",
  "romanian-deadlift": "Stand tall, bar at your thighs, knees soft", deadlift: "Bar over the middle of your feet, back flat", "dumbbell-romanian-deadlift": "Dumbbells at your thighs, knees soft",
  "hip-thrust": "Upper back on the bench, bar on your hips", "glute-bridge": "Lie down, knees bent, feet close to your hips", "single-leg-glute-bridge": "Lie down, one foot on the floor, one leg up",
  "backpack-good-morning": "Hug the bag to your chest, feet hip width", "leg-curl": "Lie face down, roller just above your heels",
  "bench-press": "Eyes under the bar, feet flat, shoulders back", "dumbbell-bench-press": "Dumbbells over your chest, feet flat", "incline-dumbbell-press": "Bench at 30 degrees, dumbbells over your chest",
  "chest-press": "Handles level with your chest, back on the pad", "dumbbell-floor-press": "Lie down, knees bent, dumbbells over your chest", "push-up": "Hands under your shoulders, body in one line",
  "incline-push-up": "Hands on a strong bench, body in one line", "knee-push-up": "Knees down, hands under your shoulders",
  "overhead-press": "Bar at your collarbone, stomach tight", "dumbbell-shoulder-press": "Dumbbells at your ears, stomach tight", "shoulder-press-machine": "Back on the pad, handles at your shoulders",
  "pike-push-up": "Hands and feet on the floor, hips high", "backpack-overhead-press": "Bag at your chest, feet hip width",
  "barbell-row": "Bend forward, back flat, bar at your knees", "cable-row": "Sit tall, knees soft, arms straight", "dumbbell-row": "One hand on the bench, back flat",
  "backpack-row": "Bend forward, back flat, hold the handle", "towel-row": "Towel around a strong post, lean back",
  "lat-pulldown": "Sit tall, hands wider than your shoulders", "pull-up": "Hang with straight arms, hands wide", "dumbbell-pullover": "Lie down, one dumbbell over your chest",
  "superman-pull": "Lie face down, arms out in front", "reverse-snow-angel": "Lie face down, arms out in front",
  "dumbbell-lunge": "Stand tall, a dumbbell in each hand", "bulgarian-split-squat": "Back foot on a chair, front foot a big step ahead", "reverse-lunge": "Stand tall, feet hip width", "step-up": "One whole foot on a strong step",
  "pec-deck": "Back on the pad, elbows slightly bent", "dumbbell-fly": "Lie down, dumbbells over your chest", "wide-push-up": "Hands wide, body in one line", "wall-push-up": "One step from the wall, hands at chest height",
  "lateral-raise": "Dumbbells by your sides, lean slightly forward", "face-pull": "Rope at face height, arms straight", "rear-delt-fly": "Bend forward, back flat, arms hanging", "bottle-lateral-raise": "A full bottle in each hand, by your sides", "prone-y-raise": "Lie face down, arms in a Y shape",
  "barbell-curl": "Palms forward, elbows by your sides", "dumbbell-curl": "Palms forward, elbows by your sides", "hammer-curl": "Palms facing in, elbows by your sides", "cable-curl": "Stand close to the machine, palms forward",
  "backpack-curl": "Hold the bag's handle, elbows by your sides", "towel-curl": "Towel under one foot, hold both ends",
  "triceps-pushdown": "Elbows by your sides, hands at chest height", "overhead-triceps-extension": "Dumbbell behind your head, elbows forward", "triceps-kickback": "Bend forward, upper arms along your body", "diamond-push-up": "Hands together under your chest, body in one line", "knee-diamond-push-up": "Knees down, hands together under your chest", "chair-dip": "Hands on the edge of the chair, hips in front",
  "machine-calf-raise": "Shoulders under the pads, toes on the step", "dumbbell-calf-raise": "Stand tall, a dumbbell in each hand", "calf-raise": "Toes on a step, hands on the wall",
  plank: "Elbows under your shoulders, legs straight", "cable-crunch": "Kneel down, hold the rope at your head", "hanging-knee-raise": "Hang with straight arms, legs still", "dead-bug": "Lie down, arms up, knees over your hips", crunch: "Lie down, knees bent, hands at your head", "side-plank": "Elbow under your shoulder, legs straight"
};
for (const [id, text] of Object.entries(READY)) Object.assign(MOVES[id], {id, ready: text});

// How the hands hold: see rig.js. Dumbbells beside the body are "grip side".
const HOLDS = {
  "grip over": ["barbell-squat", "leg-press", "leg-extension", "romanian-deadlift", "deadlift", "dumbbell-romanian-deadlift", "hip-thrust", "leg-curl", "bench-press", "dumbbell-bench-press", "incline-dumbbell-press", "chest-press", "dumbbell-floor-press", "overhead-press", "dumbbell-shoulder-press", "shoulder-press-machine", "backpack-overhead-press", "barbell-row", "lat-pulldown", "pull-up", "face-pull", "triceps-pushdown", "machine-calf-raise", "hanging-knee-raise"],
  "grip under": ["barbell-curl", "dumbbell-curl", "cable-curl"],
  "grip in": ["sumo-squat", "cable-row", "backpack-row", "towel-row", "pec-deck", "hammer-curl", "backpack-curl", "towel-curl", "triceps-kickback", "cable-crunch"],
  "grip side": ["dumbbell-lunge", "dumbbell-fly", "lateral-raise", "rear-delt-fly", "bottle-lateral-raise", "dumbbell-calf-raise"],
  "open up": ["goblet-squat", "dumbbell-pullover", "overhead-triceps-extension"],
  "open in": ["prone-y-raise", "dead-bug", "crunch"],
  "open body": ["backpack-good-morning"],
  "fist in": ["plank"],
  flat: ["glute-bridge", "single-leg-glute-bridge", "push-up", "incline-push-up", "knee-push-up", "pike-push-up", "superman-pull", "reverse-snow-angel", "wide-push-up", "diamond-push-up", "knee-diamond-push-up", "chair-dip"],
  wall: ["wall-push-up", "calf-raise"]
};
const TWO = {"dumbbell-row": ["grip side", "flat"], "side-plank": ["fist in", "open side"]};
for (const [hold, ids] of Object.entries(HOLDS)) for (const id of ids) TWO[id] = [hold, hold];
for (const [id, holds] of Object.entries(TWO)) MOVES[id].holds = holds;

// Camera angles where the usual one would hide the body: [turn around the person, height].
const BEHIND = [-46, 10];
const SEEN = {
  "barbell-squat": {side: [40, 8]}, "romanian-deadlift": {side: [-34, 12]}, "dumbbell-romanian-deadlift": {side: [-34, 12]}, deadlift: {side: [40, 8]}, "barbell-row": {side: [40, 8]}, "hip-thrust": {side: [36, 14]}, "bench-press": {side: [40, 16], front: [66, 20]},
  "overhead-press": {side: [46, 6]}, "barbell-curl": {side: [46, 8]}, "pull-up": {side: [-128, 4]}, "lat-pulldown": {side: [40, 8]}, "hanging-knee-raise": {side: [38, 6]},
  "cable-row": {front: BEHIND}, "towel-row": {front: BEHIND}, "face-pull": {front: BEHIND}, "cable-curl": {front: [-40, 8]}, "triceps-pushdown": {front: BEHIND}, "cable-crunch": {front: BEHIND}, "machine-calf-raise": {side: [-30, 8], front: [34, 8]},
  "dumbbell-calf-raise": {side: [-38, 6]}, "calf-raise": {side: [-34, 8], front: [-66, 8]}, "wall-push-up": {side: [-22, 8], front: [-60, 10]}
};
for (const [id, views] of Object.entries(SEEN)) Object.assign(MOVES[id], views);
// From the head of someone who lies on their back.
for (const id of ["glute-bridge", "single-leg-glute-bridge", "dead-bug"]) MOVES[id].front = [-50, 24];
// The close view of the main muscle, where the angle found by tools/angles.mjs is not the best one to look from.
const MUSCLE = {
  "glute-bridge": [16, 4], "single-leg-glute-bridge": [16, 4], "romanian-deadlift": [-42, 14], "dumbbell-romanian-deadlift": [-42, 14], "backpack-good-morning": [-42, 14], deadlift: [-48, 14],
  "dumbbell-row": [-46, 36], "backpack-row": [-46, 36], "barbell-row": [-46, 36], "superman-pull": [58, 36], "lat-pulldown": [-20, 14], "pull-up": [-70, 10], "cable-row": [-62, 14], "towel-row": [-58, 12],
  "triceps-kickback": [6, 40], "triceps-pushdown": [-58, 12], "diamond-push-up": [-34, 28], "knee-diamond-push-up": [-34, 28], "shoulder-press-machine": [54, 14], plank: [24, 3], "cable-crunch": [18, 4],
  "hanging-knee-raise": [52, 10], "dead-bug": [30, 26], "sumo-squat": [54, 14], "goblet-squat": [58, 14], "dumbbell-lunge": [56, 12], "reverse-lunge": [56, 12], "step-up": [56, 12], "pec-deck": [62, 16], "barbell-curl": [60, 14], "towel-curl": [58, 10]
};
for (const [id, angle] of Object.entries(MUSCLE)) MOVES[id].muscle = angle;
// In a hold the angle of a joint is the target.
for (const [id, joint] of [["wall-sit", "knee"], ["plank", "hip"], ["side-plank", "hip"]]) MOVES[id].joint = joint;
// The muscles before this number do the work, the others help.
for (const move of Object.values(MOVES)) move.main = 1;

export const moveOf = id => MOVES[id];
export const viewOf = (move, name) => move[name] ?? (name === "front" ? [70, 8] : [28, 8]);

export const smooth = t => t * t * t * (t * (6 * t - 15) + 10);

// A rep as people do it: the hard part in about a second, the way back slow.
export function timeline(move) {
  // `text` is shown while the phase runs.
  if (move.hold) return [{from: 0, to: 0, seconds: 4, text: move.say[0], breath: "Keep breathing"}];
  const [first, second] = move.say;
  return move.down ? [
    {from: 0, to: 1, seconds: 2.4, text: first, breath: "Breathe in"},
    {from: 1, to: 1, seconds: 0.35, text: second, breath: "Breathe out"},
    {from: 1, to: 0, seconds: 1.3, text: second, breath: "Breathe out"},
    {from: 0, to: 0, seconds: 0.6, text: first, breath: "Breathe in"}
  ] : [
    {from: 0, to: 1, seconds: 1.3, text: first, breath: "Breathe out"},
    {from: 1, to: 1, seconds: 0.6, text: first, breath: "Breathe out"},
    {from: 1, to: 0, seconds: 2.4, text: second, breath: "Breathe in"},
    {from: 0, to: 0, seconds: 0.45, text: first, breath: "Breathe out"}
  ];
}

// The hard part goes slower where the weight pulls most, and slower still with tired muscles.
const HARDEST = 0.42;
function push(t, tired) {
  const slow = 0.36 + 0.34 * tired;
  return smooth(t - slow * (Math.sin(2 * Math.PI * (t - HARDEST)) + Math.sin(2 * Math.PI * HARDEST)) / (2 * Math.PI));
}

// Where a rep is at a moment: how far (0 to 1), which phase, and how hard the muscles work. `tired` goes from 0 to 1.
export function moment(phases, seconds, tired = 0) {
  const total = phases.reduce((sum, phase) => sum + phase.seconds, 0);
  let left = ((seconds % total) + total) % total;
  let index = 0;
  while (left >= phases[index].seconds) {
    left -= phases[index].seconds;
    index += 1;
  }
  const phase = phases[index];
  const part = left / phase.seconds;
  const lifting = phase.breath === "Breathe out";
  const at = phase.from + (phase.to - phase.from) * (lifting ? push(part, tired) : smooth(part));
  const effort = phases.length === 1 ? 0.75 + 0.25 * Math.sin(part * Math.PI * 2) : lifting ? (phase.from === phase.to ? 1 : 0.7 + 0.3 * Math.sin(part * Math.PI)) : 0.4;
  return {at, phase, index, effort, total, part, rep: Math.floor(seconds / total)};
}

// The parts of a rep a person can look at on their own: when each starts and how long it moves.
export function partsOf(move) {
  const phases = timeline(move);
  let start = 0;
  return phases.flatMap((phase, index) => {
    const part = phase.from === phase.to && phases.length > 1 ? [] : [{index, start, seconds: phase.seconds, text: phase.text, breath: phase.breath}];
    start += phase.seconds;
    return part;
  });
}

import {smooth} from "./clock.js";

// What makes the figure look alive between and during the reps: breath, a blink now and then, tired muscles that shake.
const WAIT = 3.2;

// Air in the lungs, from 0 to 1. It follows the words "Breathe in" and "Breathe out".
function airOf(phases, index, part) {
  const phase = phases[index];
  if (phases.length === 1) return 0.5 - 0.5 * Math.cos(part * Math.PI * 2);
  const filled = one => Number(one.breath === "Breathe in");
  if (phase.from !== phase.to) return filled(phase) ? smooth(part) : 1 - smooth(part);
  // Nothing moves here, so the air stays as the part before left it.
  return filled(phases[(index + phases.length - 1) % phases.length]);
}

// `now` is what the clock says. Before the first rep `seconds` is below 0 and the figure takes a calm breath.
export function lifeOf(phases, seconds, now, tired = 0) {
  const waiting = seconds < 0;
  const first = phases.length > 1 && phases[0].breath === "Breathe out";
  const calm = 0.5 - 0.5 * Math.cos(seconds / WAIT * Math.PI * 2);
  const breath = (waiting ? first ? 1 - calm : calm : airOf(phases, now.index, now.part)) * (0.85 + 0.35 * tired);
  const strain = waiting || phases.length > 1 && now.phase.breath !== "Breathe out" ? 0 : tired;
  const [turn, inside] = [Math.floor(seconds / 3.7), ((seconds % 3.7) + 3.7) % 3.7 - (Math.abs(Math.floor(seconds / 3.7)) % 3) * 0.6];
  return {
    breath, sweat: tired * 0.8, blink: inside > 0 && inside < 0.17 ? Math.sin(inside / 0.17 * Math.PI) : 0,
    shake: 0.006 * strain * Math.sin(seconds * 53 + turn) * Math.sin(seconds * 11)
  };
}

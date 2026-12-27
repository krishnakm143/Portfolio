import {useCallback, useEffect, useRef, useState, useSyncExternalStore} from "react";
import {exercise} from "../logic/exercises.js";
import {figureOf} from "../logic/figure.js";
import {WORKING} from "../format.js";
import {moment, partsOf, timeline} from "../motion/clock.js";
import {chase, lookOf, nearest, otherOf, regionOf, shotOf} from "../motion/director.js";
import {lifeOf} from "../motion/life.js";
import {CHEER, moveOf, POSE, REST, viewOf} from "../motion/moves.js";
import {getPainter, subscribePainter} from "../motion/painter.js";
import {useStore} from "../store.js";
import {tick} from "../timer.js";
import {still} from "./morph.js";

const ease = t => 1 - (1 - t) ** 3;

// Pixels per point. A phone that cannot keep up gets a softer picture instead of a jerky one.
let sharp = 2;
const SLOW = 0.045;

function fit(canvas) {
  const ratio = Math.min(sharp, window.devicePixelRatio || 1);
  const {clientWidth: width, clientHeight: height} = canvas;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext("2d");
  ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  return {ctx, width, height};
}

const useFigure = () => figureOf(useStore());

// Undefined while the 3D figure loads, null when this phone cannot show it.
export function usePainter() {
  const figure = useFigure();
  const subscribe = useCallback(listener => subscribePainter(figure, listener), [figure]);
  return useSyncExternalStore(subscribe, () => getPainter(figure));
}

// Drawn ahead of time by tools/stills.mjs. `figure` is only given where the choice is not saved yet.
export function Still({id, figure, ...rest}) {
  const own = useFigure();
  return <img src={`/moves/${figure ?? own}/${id}.webp`} alt="" width="400" height="400" {...rest} />;
}

// Runs a painter on every frame while the canvas can be seen, and once when it stands still.
function useFrames(canvas, on, paint, playing, redraw) {
  const latest = useRef(paint);
  useEffect(() => { latest.current = paint; });
  useEffect(() => {
    const node = canvas.current;
    if (!on) return;
    let id = 0;
    let last = 0;
    let seen = true;
    let slow = 0;
    const draw = step => {
      const {ctx, width, height} = fit(node);
      if (!ctx || !width) return false;
      return latest.current(ctx, width, height, step);
    };
    const tick = now => {
      const step = last ? (now - last) / 1000 : 0;
      slow = step > SLOW ? slow + 1 : 0;
      if (slow > 15 && sharp > 1) [sharp, slow] = [sharp - 0.5, 0];
      const busy = draw(Math.min(0.1, step));
      last = now;
      if (seen && (playing || busy)) id = requestAnimationFrame(tick);
      else last = id = 0;
    };
    const wake = () => { if (!id) id = requestAnimationFrame(tick); };
    draw(0);
    wake();
    const watch = window.IntersectionObserver && new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) wake();
    });
    const size = window.ResizeObserver && new ResizeObserver(wake);
    watch?.observe(node);
    size?.observe(node);
    return () => {
      cancelAnimationFrame(id);
      watch?.disconnect();
      size?.disconnect();
    };
  }, [canvas, on, playing, redraw]);
}

function Icon({name}) {
  const shapes = {
    pause: <path d="M8 5v14M16 5v14" />,
    play: <path d="M8 5l11 7-11 7z" fill="currentColor" />,
    turn: <path d="M4 12a8 4.5 0 1 1 5 4.2M9 13v3.6h3.6" />,
    mistake: <path d="M12 4.5l8.5 15h-17zM12 10v4.2M12 17v.2" />,
    guide: <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
  };
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>;
}

// Seconds the figure waits in the start position while the camera comes around and the muscles get their names.
const INTRO = 3.2;
const COUNT_IN = 3;
const READY = -1;
// The camera leaves for the next look a moment before the next rep starts.
const EARLY = 0.5;
// How long the camera takes to get to a new look.
const TRAVEL = {yaw: 0.62, pitch: 0.62, near: 0.55, closer: 0.55, path: 0.22, angle: 0.22, names: 0.3};

// The exercise, taught: how to get ready, each part of the rep, and the common mistake beside the right form.
// `small` keeps to the stage alone. `count` is a number of reps to do together with the figure, `rounds` is 2 when each side gets them. `quiet` leaves the figure without words and buttons.
export default function FormView({id, small = false, count = 0, rounds = 1, quiet = false, onCounted, onGuide, children}) {
  const move = moveOf(id);
  const {name} = exercise(id);
  const paint = usePainter();
  const canvas = useRef(null);
  const bars = useRef([]);
  const [playing, setPlaying] = useState(() => !still());
  const [slow, setSlow] = useState(false);
  const main = move.view ?? "side";
  const [view, setView] = useState(main);
  const [wrong, setWrong] = useState(false);
  const [index, setIndex] = useState(playing ? READY : 0);
  const [beat, setBeat] = useState(null);
  const [turns, setTurns] = useState(0);
  const phases = timeline(move);
  const parts = partsOf(move);
  const ready = index === READY && !wrong;
  const phase = phases[Math.max(0, Math.min(index, phases.length - 1))];
  const running = playing || count > 0;
  // Everything that changes sixty times a second stays out of React.
  // `led` is true while the camera chooses its own look, `free` after a finger turned the figure.
  const live = useRef({seconds: playing ? -INTRO : phases[0].seconds, stop: null, led: playing, free: false, camera: null, wrong: 0, wrongFor: 0, aside: quiet || count ? 0 : 1, held: null, count: null, beat: null, kept: {}});

  function counting(now, step) {
    if (!count) return Object.assign(now, {count: null, beat: null});
    now.count = now.count === null ? 0 : now.count + step;
    const {total} = moment(phases, 0);
    const long = COUNT_IN + count * total;
    const round = Math.floor(now.count / long);
    const inside = now.count % long - COUNT_IN;
    now.seconds = Math.max(0, inside);
    const next = inside < 0 ? `${round ? "turn" : "in"} ${Math.ceil(-inside)}` : `rep ${Math.min(count, Math.floor(inside / total) + 1)}`;
    if (round >= rounds) {
      now.count = null;
      onCounted?.();
    } else if (next !== now.beat) {
      now.beat = next;
      tick(next === "rep 1");
      setBeat(next);
    }
  }

  useFrames(canvas, paint, (ctx, width, height, step) => {
    const now = live.current;
    const instant = still();
    const drift = (value, goal, speed) => instant ? goal : goal > value ? Math.min(goal, value + step * speed) : Math.max(goal, value - step * speed);
    if (count) counting(now, step);
    else {
      Object.assign(now, {count: null, beat: null});
      if (playing) now.seconds += step * (slow && now.seconds > 0 ? 0.4 : 1);
      if (now.stop !== null && now.seconds >= now.stop) {
        Object.assign(now, {seconds: now.stop - 0.001, stop: null});
        setPlaying(false);
      }
    }
    now.wrong = drift(now.wrong, Number(wrong), 1 / 0.45);
    now.wrongFor = wrong ? now.wrongFor + step : 0;
    const tools = Number(!count && !quiet);
    now.aside = drift(now.aside, tools, 1 / 0.35);

    const waiting = now.seconds < 0;
    const {total} = moment(phases, 0);
    const rep = Math.floor((now.seconds + EARLY) / total);
    // The last reps are the hardest.
    const tired = instant || wrong || waiting ? 0 : count ? Math.min(1, Math.floor(now.seconds / total) / Math.max(4, count - 1)) : quiet ? Math.min(1, now.seconds / 45) : (Math.floor(now.seconds / total) % 4) * 0.22;
    const clock = moment(phases, Math.max(0, now.seconds), tired);
    const {at, effort, index: current, part} = waiting ? {at: 0, effort: 0.5, index: READY, part: 1 + now.seconds / INTRO} : clock;
    const life = instant ? {} : lifeOf(phases, now.seconds, clock, tired);

    // Where the camera wants to be.
    const teaching = !count && !quiet;
    // The mistake is seen from near, and every third time as a whole.
    const far = now.wrongFor < 1.4 || Math.floor(now.wrongFor / total) % 3 === 2;
    const look = wrong ? "mistake" : waiting ? "ready" : !teaching || instant ? "whole" : now.stop !== null || now.focus ? "joint" : now.led ? lookOf(rep) : view === main ? "whole" : "other";
    const goal = {...shotOf(move, look)};
    if (look === "mistake" && far && !instant) goal.closer = 0;
    if (instant && !wrong) [goal.yaw, goal.pitch] = viewOf(move, view);
    if (!teaching && !move.hold) goal.angle = 0;
    if (teaching && !running && !wrong && !now.focus) goal.names = 1;
    if (now.held !== null || !teaching) goal.names = 0;
    now.camera ??= Object.fromEntries(Object.entries(goal).map(([name, value]) => [name, {value: name === "yaw" && waiting ? value - 46 : name === "names" ? 0 : value, speed: 0}]));
    const {camera} = now;
    let moving = false;
    for (const [name, seconds] of Object.entries(TRAVEL)) {
      const one = camera[name];
      if (name === "yaw" && (now.free || now.held !== null)) {
        // A push keeps the figure turning a little.
        if (now.held !== null) continue;
        one.value += one.speed * step;
        one.speed = instant || Math.abs(one.speed) < 2 ? 0 : one.speed * Math.exp(-step * 3.4);
      } else if (instant) Object.assign(one, {value: goal[name], speed: 0});
      else if (step) chase(one, name === "yaw" ? nearest(goal.yaw, one.value) : goal[name], step, seconds);
      moving ||= one.speed !== 0;
    }
    const sway = instant || now.free || now.held !== null || !running ? 0 : 3 * Math.sin(now.seconds * 0.55);
    if (camera.names.value < 0.02) now.kept = {};
    now.sway = instant ? 0 : (now.sway ?? 0) + (sway - (now.sway ?? 0)) * Math.min(1, step * 2);
    paint(ctx, width, height, move, {
      at: Math.max(0, Math.min(1, at + (life.shake ?? 0))), effort, ...life, seconds: now.seconds + INTRO, wrong: ease(now.wrong), region: regionOf(move),
      yaw: camera.yaw.value + now.sway, pitch: camera.pitch.value, near: camera.near.value, closer: camera.closer.value, path: camera.path.value, angle: camera.angle.value * (1 - now.wrong),
      low: small ? 74 : 0, aside: (small ? 56 : 30) * ease(now.aside), labels: {share: camera.names.value, names: WORKING, kept: now.kept, step: instant ? 1 : step, top: 26, tools: small ? 200 : 170, bottom: small ? 96 : 24}
    });
    // The bar of the running part fills, those before it are full.
    parts.forEach((one, i) => {
      const bar = bars.current[i];
      if (!bar) return;
      const past = !waiting && one.index < current && !(current === phases.length - 1 && phases.length > 1);
      bar.style.transform = `scaleX(${current === one.index ? part : Number(past)})`;
    });
    if (bars.current.ready) bars.current.ready.style.transform = `scaleX(${waiting ? part : 0})`;
    setIndex(current);
    return moving || Object.values(now.kept).some(one => one.moving) || now.aside !== tools || now.wrong !== Number(wrong) || now.held !== null;
  }, running, `${view} ${wrong} ${slow} ${turns} ${quiet}`);

  function choose(mistake) {
    setWrong(mistake);
    Object.assign(live.current, {stop: null, focus: false, free: false, led: true, seconds: mistake || still() ? Math.max(0, live.current.seconds) : 0});
    setView(main);
    if (!still()) setPlaying(true);
  }

  // Shows one part and stops at its end. "Get set" goes on into the rep.
  function show(part) {
    const now = live.current;
    Object.assign(now, {free: false, led: true, focus: Boolean(part)});
    if (!part) Object.assign(now, {seconds: -INTRO, stop: null});
    else Object.assign(now, {seconds: part.start, stop: move.hold ? null : part.start + part.seconds});
    if (still()) {
      if (part) now.seconds = part.start + part.seconds - 0.001;
      now.stop = null;
      setTurns(turns + 1);
    } else setPlaying(true);
  }

  function grab(event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    const now = live.current;
    Object.assign(now, {held: event.clientX, moved: 0, when: event.timeStamp});
    if (now.camera) now.camera.yaw.speed = 0;
    setTurns(turns + 1);
  }
  function drag(event) {
    const now = live.current;
    if (now.held === null || !now.camera) return;
    const by = (event.clientX - now.held) * -0.62;
    const {yaw} = now.camera;
    yaw.speed = 0.6 * yaw.speed + 0.4 * by / Math.max(0.008, (event.timeStamp - now.when) / 1000);
    yaw.value += by;
    now.moved += Math.abs(by);
    Object.assign(now, {held: event.clientX, when: event.timeStamp});
    // From here on the finger has the camera.
    if (now.moved >= 4) Object.assign(now, {free: true, led: false});
  }
  function drop(event) {
    const now = live.current;
    if (now.held === null) return;
    now.held = null;
    if (now.camera && event.timeStamp - now.when > 80) now.camera.yaw.speed = 0;
    if (event.type === "pointerup" && now.moved < 4 && !count) toggle();
    setTurns(turns + 1);
  }
  function toggle() {
    Object.assign(live.current, {stop: null, focus: playing && live.current.focus});
    setPlaying(!playing);
  }
  function turn() {
    Object.assign(live.current, {free: false, led: false, focus: false});
    setView(otherOf(view));
  }

  // Without 3D there is one picture of the right form, and the rest is told in words.
  if (paint === null) {
    return (
      <div className="form-view" data-small={small || undefined}>
        <div className="form-stage">
          <Still id={id} className="form-still" />
          {small && !quiet && <div className="form-tools"><button type="button" aria-haspopup="dialog" aria-label={`Form guide for ${name}`} onClick={onGuide}><Icon name="guide" /></button></div>}
          {children}
        </div>
        {!small && (
          <>
            <ol className="form-words"><li>{move.ready}</li>{move.say.map(text => <li key={text}>{text}</li>)}</ol>
            <p className="form-work">Common mistake: <b>{move.wrong.text}.</b> {move.wrong.fix}.</p>
            <p className="form-work">Working muscles: <b>{move.work.map(muscle => WORKING[muscle]).join(", ")}</b></p>
          </>
        )}
      </div>
    );
  }

  const [text, more] = wrong ? [move.wrong.text, move.wrong.fix] : ready ? ["Get set", move.ready] : [phase.text, phase.breath];
  const [kind, number] = beat?.split(" ") ?? [];
  return (
    <div className="form-view" data-wrong={wrong || undefined} data-small={small || undefined}>
      <div className="form-stage" data-ready={paint ? "" : undefined}>
        <Still id={id} className="form-still" />
        <canvas ref={canvas} role="img" aria-label={`${wrong ? "Common mistake" : "Right form"} for ${name}. ${wrong ? `${move.wrong.text}. ${move.wrong.fix}` : [move.ready, ...move.say].join(". ")}.`}
          onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} />
        {count > 0 ? beat && (
          <p className="form-count" key={beat}><b>{number}</b><span>{kind === "rep" ? `of ${count} reps` : kind === "turn" ? "Switch sides" : "Get ready"}</span></p>
        ) : !quiet && (
          <>
            <div className="form-tools">
              <button type="button" aria-label={playing ? "Pause animation" : "Play animation"} onClick={toggle}><Icon name={playing ? "pause" : "play"} /></button>
              {!small && !move.hold && <button type="button" aria-pressed={slow} aria-label="½× speed, slow motion" onClick={() => setSlow(!slow)}><b>½×</b></button>}
              <button type="button" aria-label="Turn the figure" onClick={turn}><Icon name="turn" /></button>
              {small && <button type="button" aria-pressed={wrong} aria-label="Common mistake" onClick={() => choose(!wrong)}><Icon name="mistake" /></button>}
              {small && <button type="button" aria-haspopup="dialog" aria-label={`Form guide for ${name}`} onClick={onGuide}><Icon name="guide" /></button>}
            </div>
          </>
        )}
        {small && !count && !quiet && (
          <p className="form-say" key={wrong ? "wrong" : ready ? "ready" : phase.text}><b>{text}</b><span>{more}</span></p>
        )}
        {small && !wrong && <div className="form-bar" aria-hidden="true">{parts.map((part, i) => <i key={part.index} style={{flexGrow: part.seconds}}><i ref={node => { bars.current[i] = node; }} /></i>)}</div>}
        {children}
      </div>
      {!small && (
        <div className="form-switch" role="group" aria-label="Form">
          <button type="button" aria-pressed={!wrong} onClick={() => choose(false)}>Right form</button>
          <button type="button" aria-pressed={wrong} onClick={() => choose(true)}>Common mistake</button>
        </div>
      )}
      {!small && (wrong ? (
        <div className="form-fault"><b>{text}</b><p>{more}.</p><p className="form-key">The green shape shows the right form.</p></div>
      ) : (
        <ol className="form-steps">
          <li><button type="button" aria-current={ready ? "step" : undefined} onClick={() => show(null)}><b>Get set</b><span>{move.ready}</span><i ref={node => { bars.current.ready = node; }} /></button></li>
          {parts.map((part, i) => (
            <li key={part.index}>
              <button type="button" aria-current={!ready && phase.text === part.text ? "step" : undefined} onClick={() => show(part)}>
                <b>{part.text}</b><span>{part.breath}</span><i ref={node => { bars.current[i] = node; }} />
              </button>
            </li>
          ))}
        </ol>
      ))}
      {!small && <ul className="form-muscles" aria-label="Working muscles">{move.work.map(muscle => <li key={muscle}>{WORKING[muscle]}</li>)}</ul>}
    </div>
  );
}

// The moving figure on its own, as a picture.
export function FormLoop({id}) {
  const paint = usePainter();
  const move = moveOf(id);
  const canvas = useRef(null);
  const seconds = useRef(0);
  const [playing] = useState(() => !still());
  const phases = timeline(move);
  useFrames(canvas, paint, (ctx, width, height, step) => {
    seconds.current += step;
    const now = playing ? seconds.current : phases[0].seconds;
    const clock = moment(phases, now);
    const [yaw, pitch] = viewOf(move, move.view ?? "side");
    // A slow sway around the body, a little nearer and back again, shows its depth.
    paint(ctx, width, height, move, {
      at: clock.at, effort: clock.effort, ...(playing ? lifeOf(phases, now, clock) : {}), yaw: yaw + (playing ? 12 * Math.sin(now * 0.4) : 0), pitch,
      near: playing ? 0.22 - 0.22 * Math.cos(now * 0.3) : 0, region: regionOf(move), seconds: now
    });
  }, playing, id);
  return (
    <div className="form-loop" data-ready={paint ? "" : undefined} aria-hidden="true">
      <Still id={id} className="form-still" />
      <canvas ref={canvas} />
    </div>
  );
}

export const FormThumb = props => <Still {...props} className="form-thumb" loading="lazy" />;

// A standing body that shows how much each muscle works, from 0 to 1. It turns around once, then a finger can turn it.
export function BodyMap({levels, label}) {
  const paint = usePainter();
  const canvas = useRef(null);
  const live = useRef({yaw: still() ? 62 : -118, to: 62, held: null});
  const [side, setSide] = useState("front");
  const [turn, setTurn] = useState(0);
  useFrames(canvas, paint, (ctx, width, height, step) => {
    const now = live.current;
    if (now.held === null) now.yaw += (now.to - now.yaw) * (still() ? 1 : Math.min(1, step * 3.2));
    paint(ctx, width, height, POSE, {at: 0, work: levels, effort: 0.7, yaw: now.yaw, pitch: 6, frame: [62, 6], room: 0.94});
    return Math.abs(now.to - now.yaw) > 0.2 || now.held !== null;
  }, false, `${turn} ${JSON.stringify(levels)}`);

  function face(next) {
    live.current.to = next === "front" ? 62 : 242;
    setSide(next);
    setTurn(turn + 1);
  }
  function grab(event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    live.current.held = event.clientX - live.current.yaw * -1.6;
    setTurn(turn + 1);
  }
  function drag(event) {
    const now = live.current;
    if (now.held === null) return;
    now.yaw = (event.clientX - now.held) / -1.6;
    now.to = now.yaw;
  }

  if (paint === null) return null;
  return (
    <div className="body-map">
      <canvas ref={canvas} role="img" aria-label={label} onPointerDown={grab} onPointerMove={drag} onPointerUp={() => { live.current.held = null; }} onPointerCancel={() => { live.current.held = null; }} />
      <div className="body-sides" role="group" aria-label="Side of the body">
        {["front", "back"].map(name => <button key={name} type="button" aria-pressed={side === name} onClick={() => face(name)}>{name === "front" ? "Front" : "Back"}</button>)}
      </div>
    </div>
  );
}

// Someone who rests between two sets.
export function Resting() {
  const paint = usePainter();
  const canvas = useRef(null);
  const seconds = useRef(0);
  const [playing] = useState(() => !still());
  useFrames(canvas, paint, (ctx, width, height, step) => {
    seconds.current += step;
    const now = playing ? seconds.current : 0;
    // Deep breaths after the set.
    const breath = playing ? 0.55 - 0.55 * Math.cos(now * 2.1) : 0;
    paint(ctx, width, height, REST, {at: 0, effort: 0, breath, sweat: 0.75, blink: now % 3.7 > 3.53 ? 1 : 0, yaw: 58 + 12 * Math.sin(now * 0.3), pitch: 5, frame: [58, 5], seconds: now, low: 18, room: 0.8});
  }, playing, "");
  return <canvas ref={canvas} data-ready={paint ? "" : undefined} aria-hidden="true" />;
}

const COLORS = ["#ff5a45", "#ffcf33", "#5aa9ff", "#3ddc84", "#ffffff"];

// The end of a workout: a jump and falling plates.
export function Cheer() {
  const paint = usePainter();
  const canvas = useRef(null);
  const seconds = useRef(0);
  const [playing] = useState(() => !still());
  const [bits] = useState(() => Array.from({length: 46}, (_, i) => ({
    x: (i * 0.618) % 1, delay: (i * 0.37) % 1.6, speed: 0.26 + ((i * 0.29) % 1) * 0.22, size: 4 + (i * 7) % 7, sway: (i * 1.7) % 6, color: COLORS[i % COLORS.length]
  })));
  useFrames(canvas, paint, (ctx, width, height, step) => {
    seconds.current += step;
    const now = seconds.current;
    const jump = playing ? Math.abs(Math.sin(now * 2.6)) ** 0.8 * Math.max(0.35, 1 - now / 14) : 1;
    paint(ctx, width, height, CHEER, {at: jump, effort: jump, yaw: 62, pitch: 6, seconds: now});
    for (const {x, delay, speed, size, sway, color} of bits) {
      const fall = playing ? (now - delay) * speed : (x * 7) % 1;
      if (fall < 0 || fall > 1.1) continue;
      const [left, top] = [x * width + Math.sin(now * 2 + sway) * 12, fall * height];
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(left, top, size, size * Math.abs(Math.cos(now * 4 + sway)) + 0.6, sway, 0, 7);
      ctx.fill();
    }
  }, playing, "");
  if (paint === null) return <div className="form-loop" aria-hidden="true"><Still id="pose-front" className="form-still" /></div>;
  return <div className="form-loop" data-ready="" aria-hidden="true"><canvas ref={canvas} /></div>;
}

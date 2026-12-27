export default function Stepper({label, value, unit, onStep, less, more, min = 0}) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" className="step" aria-label={less} disabled={value <= min} onClick={() => onStep(-1)}>−</button>
      <output><b style={{"--n": String(value).length}}>{value}</b> {unit}</output>
      <button type="button" className="step" aria-label={more} onClick={() => onStep(1)}>+</button>
    </div>
  );
}

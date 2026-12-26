import {platesPerSide} from "../logic/exercises.js";

const PLATES = {
  25: {height: 104, width: 20, color: "var(--plate-red)"},
  20: {height: 104, width: 18, color: "var(--plate-blue)"},
  15: {height: 92, width: 16, color: "var(--plate-yellow)"},
  10: {height: 76, width: 14, color: "var(--plate-green)"},
  5: {height: 56, width: 12, color: "var(--chalk)"},
  2.5: {height: 44, width: 10, color: "var(--ink)"},
  1.25: {height: 34, width: 8, color: "var(--steel)"}
};

const MIDDLE = 180;
const COLLAR = 62;

export function platesText(kg) {
  const plates = platesPerSide(kg);
  return plates.length ? `${plates.map(plate => String(plate)).join(" + ")} kg on each side, 20 kg bar` : "Just the bar, 20 kg";
}

// The picture is the instruction: what to slide on each side, biggest plate inside.
export default function Barbell({kg}) {
  const plates = platesPerSide(kg);
  let offset = COLLAR + 8;
  const placed = plates.map((plate, index) => {
    const shape = PLATES[plate];
    const x = offset;
    offset += shape.width + 2;
    return {...shape, plate, x, index};
  });
  return (
    <svg className="barbell" viewBox="0 0 360 120" role="img" aria-label={platesText(kg)}>
      <rect x="10" y="56" width="340" height="8" rx="3" fill="var(--steel)" />
      {[-1, 1].map(side => (
        <g key={side} transform={side < 0 ? `translate(${MIDDLE} 0) scale(-1 1)` : `translate(${MIDDLE} 0)`}>
          <rect x={COLLAR} y="50" width="6" height="20" rx="2" fill="var(--ink-soft)" />
          {placed.map(({x, height, width, color, plate, index}) => (
            <rect key={`${index}-${plate}`} className="plate" style={{"--n": index}} x={x} y={60 - height / 2} width={width} height={height} rx="4"
              fill={color} stroke="var(--ink)" strokeWidth="1.5" />
          ))}
        </g>
      ))}
    </svg>
  );
}

export function Dumbbell() {
  return (
    <svg className="barbell" viewBox="0 0 360 120" aria-hidden="true">
      <rect x="130" y="54" width="100" height="12" rx="4" fill="var(--steel)" />
      {[104, 230].map(x => <rect key={x} x={x} y="26" width="26" height="68" rx="6" fill="var(--ink)" />)}
      {[88, 256].map(x => <rect key={x} x={x} y="36" width="16" height="48" rx="5" fill="var(--ink-soft)" />)}
    </svg>
  );
}

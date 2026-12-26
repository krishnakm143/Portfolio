import {Matrix4, Quaternion, Vector3} from "three";

// Turns the joints of a pose into one matrix for every bone of the 3D person.
// Each matrix takes a point of the resting body to its place in the pose.
const V = ([x, y, z]) => new Vector3(x, y, z);
const FULL = new Vector3(1, 1, 1);
const FINGERS = [1, 2, 3, 4, 5];
const CURL = {grip: [66, 88, 46], flat: [-6, 2, 2], open: [14, 20, 14], fist: [78, 92, 60]};

// A turn whose y axis is `axis` and whose x axis leans to `hint`.
function basis(axis, hint) {
  const y = axis.clone().normalize();
  const x = hint.clone().addScaledVector(y, -hint.dot(y));
  if (x.lengthSq() < 1e-6) x.set(y.y, -y.x, 0).addScaledVector(y, -(y.y * y.x - y.x * y.y));
  x.normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y)));
}
const turnFrom = (rest, posed) => posed.clone().multiply(rest.clone().invert());

// Move `from` to `to`, turn by `turn`, and make the bone `long` times as long along its resting direction.
function carry(from, to, turn, axis, long = 1) {
  const matrix = new Matrix4().makeTranslation(to).multiply(new Matrix4().makeRotationFromQuaternion(turn));
  if (axis && long !== 1) {
    const {x, y, z} = axis.clone().normalize();
    const k = long - 1;
    matrix.multiply(new Matrix4().set(1 + k * x * x, k * x * y, k * x * z, 0, k * x * y, 1 + k * y * y, k * y * z, 0, k * x * z, k * y * z, 1 + k * z * z, 0, 0, 0, 0, 1));
  }
  return matrix.multiply(new Matrix4().makeTranslation(-from.x, -from.y, -from.z));
}
const about = (point, axis, degrees) => new Matrix4().makeTranslation(point)
  .multiply(new Matrix4().makeRotationAxis(axis, degrees * Math.PI / 180))
  .multiply(new Matrix4().makeTranslation(-point.x, -point.y, -point.z));

function restOf({joints}) {
  const rest = {spine: joints.spine.map(V), neck: V(joints.neck), head: V(joints.head)};
  for (const side of ["R", "L"]) {
    const at = Object.fromEntries(["hip", "knee", "ankle", "ball", "shoulder", "elbow", "wrist", "clavicle"].map(name => [name, V(joints[name + side])]));
    const fingers = joints[`fingers${side}`].map(row => row.map(V));
    const upper = at.elbow.clone().sub(at.shoulder);
    const fore = at.wrist.clone().sub(at.elbow);
    const hand = fingers[2][0].clone().add(fingers[3][0]).multiplyScalar(0.5).sub(at.wrist);
    const thumbSide = fingers[1][0].clone().sub(fingers[4][0]);
    const palm = new Vector3().crossVectors(hand, thumbSide).multiplyScalar(side === "R" ? -1 : 1).normalize();
    const thigh = at.knee.clone().sub(at.hip);
    const shin = at.ankle.clone().sub(at.knee);
    const ahead = new Vector3(1, 0, 0);
    rest[side] = {
      ...at, fingers, upper, fore, hand, palm, thumbSide: thumbSide.normalize(), thigh, shin,
      turns: {
        upper: basis(upper, fore), fore: basis(fore, upper.clone().negate()), hand: basis(hand, palm),
        thigh: basis(thigh, ahead), shin: basis(shin, ahead), foot: basis(ahead, new Vector3(0, 1, 0))
      }
    };
  }
  rest.pelvis = rest.R.hip.clone().add(rest.L.hip).multiplyScalar(0.5);
  rest.tall = rest.R.shoulder.y - rest.pelvis.y;
  return rest;
}

// Which way a palm looks, from the forearm and the way the hand holds something.
function palmOf(hold, fore, side, joints) {
  const [x, y] = [fore.x, fore.y];
  const inSide = () => new Vector3().crossVectors(new Vector3(1, 0, 0), fore).multiplyScalar(side);
  switch (hold) {
    case "over": return new Vector3(y, -x, 0).normalize();
    case "under": return new Vector3(-y, x, 0).normalize();
    case "in": return new Vector3(-0.001 * y, 0, -side);
    case "body": return V(joints.front).negate();
    case "up": return new Vector3(0, 1, 0);
    default: return inSide();
  }
}

export function makeRig(info) {
  const rest = restOf(info);
  const matrices = Object.fromEntries(info.bones.map(name => [name, new Matrix4()]));

  function spine(joints) {
    const right = V(joints.right);
    const [low, mid, high] = [joints.pelvis, joints.waist, joints.chest].map(V);
    const [upLow, upHigh] = [mid.clone().sub(low), high.clone().sub(mid)];
    // The back follows a curve from the hips to the shoulders.
    const turnAt = share => {
      const up = upLow.clone().multiplyScalar(1 - share).add(upHigh.clone().multiplyScalar(share)).normalize();
      return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(up, right), up, right));
    };
    const pointAt = share => low.clone().multiplyScalar((1 - share) ** 2).add(mid.clone().multiplyScalar(2 * share * (1 - share))).add(high.clone().multiplyScalar(share ** 2));
    const long = low.distanceTo(mid) * 2 / rest.tall;
    const up = new Vector3(0, 1, 0);
    matrices.pelvis.copy(carry(rest.pelvis, low, turnAt(0), up, 1));
    rest.spine.forEach((point, i) => {
      const share = Math.max(0, (point.y - rest.pelvis.y) / rest.tall);
      const base = new Vector3(rest.pelvis.x, point.y, 0);
      matrices[i < 4 ? `spine${i + 1}` : "chest"].copy(carry(base, pointAt(share), turnAt(i < 4 ? Math.min(1, share + 0.08) : 1), up, long));
    });
    const chestTurn = turnAt(1);
    const chestUp = V(joints.up);
    const headTurn = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(V(joints.nose), V(joints.crown), right));
    const neckAt = rest.neck.clone().applyMatrix4(matrices.chest);
    matrices.neck.copy(carry(rest.neck, neckAt, chestTurn.clone().slerp(headTurn, 0.5)));
    matrices.head.copy(carry(rest.head, rest.head.clone().applyMatrix4(matrices.neck), headTurn));
    return {chestTurn, hipTurn: turnAt(0), chestUp};
  }

  // `hold` is what the fingers do and which way the palm looks: "grip over", "open in", "flat" on a floor or "wall".
  function arm(joints, side, chestTurn, hold) {
    const [fingers, facing] = hold.split(" ");
    const own = rest[side];
    const sign = side === "R" ? 1 : -1;
    const [shoulder, elbow, target] = ["shoulder", "elbow", "hand"].map(name => V(joints[name + side]));
    const upper = elbow.clone().sub(shoulder);
    let fore = target.clone().sub(elbow).normalize();
    const flat = fingers === "flat" || fingers === "wall";
    const palm = flat ? new Vector3(...(fingers === "wall" ? [1, 0, 0] : [0, -1, 0])) : palmOf(facing, fore, sign, joints);
    const handWay = flat ? new Vector3(...(fingers === "wall" ? [0, 1, -0.12 * sign] : [1, 0, -0.1 * sign])).normalize() : fore.clone().addScaledVector(palm, -fore.dot(palm)).normalize();
    palm.addScaledVector(handWay, -palm.dot(handWay)).normalize();
    // A bar lies in the palm, a floor lies under it.
    const wrist = flat ? target.clone() : target.clone().addScaledVector(handWay, -7.6).addScaledVector(palm, -2.6);
    fore = wrist.clone().sub(elbow);

    const pole = V(joints[`elbowWay${side}`]);
    const across = (vector, axis) => vector.clone().addScaledVector(axis, -vector.dot(axis));
    const upperWay = upper.clone().normalize();
    const fold = across(fore.clone().normalize(), upperWay).addScaledVector(across(pole.normalize(), upperWay), -0.18);
    const upperTurn = turnFrom(own.turns.upper, basis(upper, fold));
    const swing = new Quaternion().setFromUnitVectors(own.upper.clone().normalize().applyQuaternion(chestTurn), upperWay).multiply(chestTurn);
    const foreWay = fore.clone().normalize();
    const hinge = new Vector3().crossVectors(upperWay, fold);
    const foreTurn = turnFrom(own.turns.fore, basis(fore, new Vector3().crossVectors(hinge, foreWay)));
    const handTurn = turnFrom(own.turns.hand, basis(handWay, palm));
    // The forearm twists towards the hand without bending.
    const twisted = turnFrom(basis(own.fore, own.palm), basis(fore, palm));

    const reach = own.shoulder.clone().sub(own.clavicle);
    const collarAt = own.clavicle.clone().applyMatrix4(matrices.chest);
    const collar = shoulder.clone().sub(collarAt);
    const collarTurn = new Quaternion().setFromUnitVectors(reach.clone().normalize().applyQuaternion(chestTurn), collar.clone().normalize()).multiply(chestTurn);
    matrices[`clavicle${side}`].copy(carry(own.clavicle, collarAt, collarTurn, reach, collar.length() / reach.length()));
    const upperLong = upper.length() / own.upper.length();
    matrices[`shoulder${side}`].copy(carry(own.shoulder, shoulder, chestTurn.clone().slerp(swing, 0.55)));
    matrices[`armA${side}`].copy(carry(own.shoulder, shoulder, swing.clone().slerp(upperTurn, 0.4), own.upper, upperLong));
    matrices[`armB${side}`].copy(carry(own.shoulder, shoulder, upperTurn, own.upper, upperLong));
    const foreLong = fore.length() / own.fore.length();
    matrices[`foreA${side}`].copy(carry(own.elbow, elbow, foreTurn.clone().slerp(twisted, 0.12), own.fore, foreLong));
    matrices[`foreB${side}`].copy(carry(own.elbow, elbow, foreTurn.clone().slerp(twisted, 0.65), own.fore, foreLong));
    const hand = matrices[`hand${side}`].copy(carry(own.wrist, wrist, handTurn, own.hand, 0.94));

    const curl = CURL[flat ? "flat" : fingers];
    const curlAxis = new Vector3().crossVectors(own.hand, own.palm).normalize();
    for (const finger of FINGERS) {
      let parent = hand;
      const thumb = finger === 1;
      const row = own.fingers[finger - 1];
      const thumbWay = row[3].clone().sub(row[0]).normalize();
      const inward = own.palm.clone().multiplyScalar(0.9).addScaledVector(own.thumbSide, -0.75).normalize();
      const axis = thumb ? new Vector3().crossVectors(thumbWay, inward).normalize() : curlAxis;
      const bends = thumb ? curl.map((value, i) => Math.max(0, value) * [0.42, 0.36, 0.5][i]) : curl;
      for (let part = 0; part < 3; part++) {
        const bone = matrices[`finger${finger}-${part + 1}${side}`];
        bone.copy(parent).multiply(about(row[part], axis, bends[part]));
        parent = bone;
      }
    }
  }

  function leg(joints, side, hipTurn) {
    const own = rest[side];
    const [hip, knee, ankle] = ["hip", "knee", "ankle"].map(name => V(joints[name + side]));
    const thigh = knee.clone().sub(hip);
    const shin = ankle.clone().sub(knee);
    const front = V(joints[`thighFront${side}`]);
    const hinge = new Vector3().crossVectors(front, thigh.clone().normalize().negate());
    const thighTurn = turnFrom(own.turns.thigh, basis(thigh, front));
    const shinTurn = turnFrom(own.turns.shin, basis(shin, new Vector3().crossVectors(shin.clone().normalize().negate(), hinge)));
    const swing = new Quaternion().setFromUnitVectors(own.thigh.clone().normalize().applyQuaternion(hipTurn), thigh.clone().normalize()).multiply(hipTurn);
    const thighLong = thigh.length() / own.thigh.length();
    const shinLong = shin.length() / own.shin.length();
    matrices[`thighA${side}`].copy(carry(own.hip, hip, swing.slerp(thighTurn, 0.5), own.thigh, thighLong));
    matrices[`thighB${side}`].copy(carry(own.hip, hip, thighTurn, own.thigh, thighLong));
    matrices[`shinA${side}`].copy(carry(own.knee, knee, shinTurn, own.shin, shinLong));
    matrices[`shinB${side}`].copy(carry(own.knee, knee, shinTurn, own.shin, shinLong));
    const toeWay = V(joints[`toeWay${side}`]);
    const foot = matrices[`foot${side}`].copy(carry(own.ankle, ankle, turnFrom(own.turns.foot, basis(toeWay, V(joints[`soleWay${side}`]).negate()))));
    // Toes stay flat on the floor while the heel is up.
    const ball = own.ball.clone().applyMatrix4(foot);
    const lift = Math.asin(Math.max(-1, Math.min(1, -toeWay.y))) * 180 / Math.PI;
    const planted = lift > 4 && lift < 88 && ball.y < 9 ? Math.min(58, lift) : 0;
    matrices[`toe${side}`].copy(foot).multiply(about(own.ball, new Vector3(0, 0, 1), planted));
  }

  // `holds` says how the right and the left hand hold.
  return (joints, [right, left]) => {
    const {chestTurn, hipTurn} = spine(joints);
    for (const [side, hold] of [["R", right], ["L", left]]) {
      arm(joints, side, chestTurn, hold);
      leg(joints, side, hipTurn);
    }
    return matrices;
  };
}

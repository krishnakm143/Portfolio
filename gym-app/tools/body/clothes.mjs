// Gym clothes. They are tight, so they are a part of the skin: `worn` says how many centimetres a point lies inside their edge.
import {ramp, share, SIDES, smooth} from "./mesh.mjs";

const ARMS = SIDES.flatMap(side => ["armA", "armB", "foreA", "foreB", "hand", ...[1, 2, 3, 4, 5].flatMap(finger => [1, 2, 3].map(part => `finger${finger}-${part}`))].map(name => name + side));

// Distance inside the edge of the clothes, below 0 on bare skin. He wears shorts and socks, she wears a top, leggings and low socks.
export function wornBy(woman, {order, place, way, near, trunkOf, onLimb, limbs}) {
  // The fine shape of the body must not show in the edge of the cloth.
  const facing = smooth(way.map(([x]) => x), near, 24);
  const armOf = smooth(place.map((_, i) => share(order[i], ARMS)), near, 3);
  return place.map((spot, i) => {
    const shin = onLimb("shin", spot);
    const low = shin.far * limbs.shin.long;
    const sock = share(order[i], ["shinAR", "shinAL", "shinBR", "shinBL", "footR", "footL", "toeR", "toeL"]) > 0.4 ? low - limbs.shin.long * (woman ? 0.95 : 0.83) : -9;
    const [, high] = trunkOf(spot);
    const arm = armOf[i];
    if (!woman) return Math.max(-9, Math.min(9, Math.max(sock, arm > 0.5 ? -9 : Math.min(21.4 - high, (0.56 - onLimb("thigh", spot).far) * limbs.thigh.long))));
    const leggings = arm > 0.5 ? -9 : Math.min(25.5 - high, limbs.shin.long * 0.84 - low);
    return Math.max(-9, Math.min(9, Math.max(sock, leggings, topAt(spot, i))));
  });

  // A hem under the chest, a round neck, straps over the shoulder that come together at the back.
  function topAt(spot, i) {
    const [side, high] = trunkOf(spot);
    const front = ramp(facing[i], -0.35, 0.35);
    const mixed = (back, ahead) => back + (ahead - back) * front;
    const neck = (Math.hypot(side / mixed(5.2, 7.4), (high - mixed(66, 66)) / mixed(9, 10.5)) - 1) * 6;
    const sleeve = Math.hypot((side - mixed(21.5, 23)) / 1, (high - mixed(52, 54.5)) / 1.35) - mixed(9.4, 8.6);
    return Math.max(-9, Math.min(high - 33, neck, sleeve, 70 - high, (0.5 - armOf[i]) * 14));
  }
}

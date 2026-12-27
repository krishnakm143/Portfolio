import {CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Shape, TubeGeometry, Vector2, Vector3} from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

// Gym equipment as solid objects. props.js says what stands where, this file gives it a body.
const LOOK = {
  metal: {color: "#c9d0d8", metalness: 1, roughness: 0.24},
  iron: {color: "#23262c", metalness: 0.35, roughness: 0.5},
  pad: {color: "#17191e", metalness: 0, roughness: 0.62},
  mat: {color: "#2f3a4d", metalness: 0, roughness: 0.92},
  bag: {color: "#c9502b", metalness: 0, roughness: 0.8},
  wood: {color: "#b98a5a", metalness: 0, roughness: 0.7},
  wall: {color: "#353c49", metalness: 0.1, roughness: 0.75},
  cloth: {color: "#e9e4da", metalness: 0, roughness: 0.95},
  water: {color: "#7cc4ff", metalness: 0, roughness: 0.12, transparent: true, opacity: 0.6}
};
const UP = new Vector3(0, 1, 0);
const V = ([x, y, z]) => new Vector3(x, y, z);

function roundedBox(long, tall, wide, round = 1.6) {
  const r = Math.min(round, long / 2.2, tall / 2.2);
  const [x, y] = [long / 2 - r * 0.5, tall / 2 - r * 0.5];
  const c = Math.min(r, x, y);
  const shape = new Shape();
  shape.moveTo(-x + c, -y);
  shape.lineTo(x - c, -y); shape.quadraticCurveTo(x, -y, x, -y + c);
  shape.lineTo(x, y - c); shape.quadraticCurveTo(x, y, x - c, y);
  shape.lineTo(-x + c, y); shape.quadraticCurveTo(-x, y, -x, y - c);
  shape.lineTo(-x, -y + c); shape.quadraticCurveTo(-x, -y, -x + c, -y);
  const edge = r * 0.5;
  const depth = Math.max(0.2, wide - edge * 2);
  return new ExtrudeGeometry(shape, {depth, bevelEnabled: true, bevelSize: edge, bevelThickness: edge, bevelSegments: 3, curveSegments: 4}).translate(0, 0, -depth / 2);
}

// A school bag: a soft body, a front pocket, a flap, zips, a handle and two shoulder straps. Made of three parts with a material each.
function schoolBag(tall, deep, wide) {
  const top = tall / 2;
  const soft = (long, high, across, round, x, y) => roundedBox(across, high, long, round).rotateY(Math.PI / 2).translate(x, y, 0);
  const tube = (points, r) => new TubeGeometry(new CatmullRomCurve3(points.map(V)), 20, r, 8);
  const parts = [
    [soft(deep, tall, wide, 6, 0, 0), soft(5, tall * 0.42, wide * 0.74, 4, deep / 2 + 1.4, -tall * 0.2)],
    [soft(deep * 0.96, tall * 0.2, wide * 1.03, 5, 0.8, tall * 0.41), soft(5.4, 1.2, wide * 0.66, 0.6, deep / 2 + 1.6, -tall * 0.03),
      tube([[0, top - 1, -5], [0, top + 2.6, -4], [0, top + 2.6, 4], [0, top - 1, 5]], 1.1),
      ...[-1, 1].map(side => tube([[-deep / 2 + 1, top - 3, side * 5], [-deep / 2 - 4, top - 7, side * 6], [-deep / 2 - 4.5, -2, side * 7.5], [-deep / 2 + 1, -top + 4, side * 9]], 1.5))],
    [soft(5.6, 1.6, wide * 0.5, 0.7, deep / 2 + 1.7, -tall * 0.26)]
  ];
  return mergeGeometries(parts.map(list => mergeGeometries(list.map(part => part.index ? part.toNonIndexed() : part))), true);
}

// A weight plate: thick rim, thin middle, a hub around the bar.
const plate = (r, width) => {
  const half = width / 2;
  const side = [[2.6, half * 1.15], [r * 0.24, half * 1.15], [r * 0.28, half * 0.55], [r * 0.7, half * 0.55], [r * 0.76, half], [r * 0.95, half], [r, half * 0.7]];
  return new LatheGeometry([...side, ...side.map(([x, y]) => [x, -y]).reverse(), side[0]].map(([x, y]) => new Vector2(x, y)), 48);
};

export function makeGear() {
  const materials = Object.fromEntries(Object.entries(LOOK).map(([name, look]) => [name, new MeshStandardMaterial(look)]));
  const plates = [new MeshStandardMaterial({color: "#1b1d22", roughness: 0.55, metalness: 0.1}), new MeshStandardMaterial({color: "#d5392c", roughness: 0.5, metalness: 0.1})];
  const bagLook = [materials.bag, new MeshStandardMaterial({color: "#2b2f3a", roughness: 0.75}), new MeshStandardMaterial({color: "#f1f3f6", roughness: 0.4})];
  const turn = new Matrix4();
  const shapes = new Map();
  const shape = (key, make) => shapes.get(key) ?? (shapes.set(key, make()), shapes.get(key));
  const group = new Group();
  const parts = [];

  function put(index, geometry, material) {
    const mesh = parts[index] ?? new Mesh();
    if (!parts[index]) {
      parts[index] = mesh;
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    mesh.geometry = geometry;
    mesh.material = material;
    mesh.visible = true;
    mesh.scale.set(1, 1, 1);
    mesh.quaternion.identity();
    return mesh;
  }

  function place(list) {
    list.forEach((item, index) => {
      if (item.pack) {
        const mesh = put(index, shape(`bag ${item.tall} ${item.deep}`, () => schoolBag(item.tall, item.deep, item.wide)), bagLook);
        mesh.position.set(...item.pack);
        mesh.quaternion.setFromRotationMatrix(turn.makeBasis(V(item.front), V(item.up), V(item.front).cross(V(item.up))));
        return;
      }
      if (item.disc) {
        const mesh = put(index, shape(`plate ${item.r} ${item.width}`, () => plate(item.r, item.width)), plates[item.tone === "bag" ? 1 : 0]);
        mesh.position.set(...item.disc);
        mesh.quaternion.setFromUnitVectors(UP, new Vector3(0, 0, 1));
        return;
      }
      if (item.from) {
        const [from, to] = [V(item.from), V(item.to)];
        const long = Math.max(0.1, from.distanceTo(to));
        const bevel = item.tone === "iron" || item.tone === "pad" ? 0.86 : 1;
        const sides = item.tone === "iron" && item.r === 5 ? 6 : 24;
        const mesh = put(index, shape(`rod ${item.r} ${bevel} ${sides}`, () => bevel === 1
          ? new CylinderGeometry(item.r, item.r, 1, sides)
          : new LatheGeometry([[0, -0.5], [item.r * bevel, -0.5], [item.r, -0.38], [item.r, 0.38], [item.r * bevel, 0.5], [0, 0.5]].map(([x, y]) => new Vector2(x, y)), sides)), materials[item.tone]);
        mesh.position.copy(from).add(to).multiplyScalar(0.5);
        mesh.quaternion.copy(new Quaternion().setFromUnitVectors(UP, to.sub(from).normalize()));
        mesh.scale.y = long;
        return;
      }
      const [a, b, , d] = item.outline;
      const [long, tall, wide] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(d[0] - a[0], d[1] - a[1]), item.z[1] - item.z[0]].map(size => Math.round(size * 4) / 4);
      const mesh = put(index, shape(`box ${long} ${tall} ${wide}`, () => roundedBox(long, tall, wide)), materials[item.tone]);
      mesh.position.set((b[0] + d[0]) / 2, (b[1] + d[1]) / 2, (item.z[0] + item.z[1]) / 2);
      mesh.rotation.set(0, 0, Math.atan2(b[1] - a[1], b[0] - a[0]));
    });
    for (let index = list.length; index < parts.length; index++) parts[index].visible = false;
  }
  return {group, place};
}

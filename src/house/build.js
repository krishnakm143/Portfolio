import * as THREE from "three";
import {SPOTS} from "../tour/path";
import {C, glowTexture, jobTexture, planksTexture, plateTexture, screenTexture} from "./labels";

// Everything is built from boxes and planes, so the house needs no model files or licences.
const lambert = color => new THREE.MeshLambertMaterial({color});
const glowing = (color, intensity = 1) => new THREE.MeshLambertMaterial({color: "#000", emissive: color, emissiveIntensity: intensity});

function box(parent, mat, [w, h, d], [x, y, z], ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  parent.add(m);
  return m;
}

function plane(parent, mat, [w, h], [x, y, z], [rx, ry] = [0, 0]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0);
  parent.add(m);
  return m;
}

// Facing a wall's normal: a plane is built facing +z.
const yaw = ([nx, , nz]) => Math.atan2(nx, nz);

function tree(parent, x, z, s, mats) {
  box(parent, mats.trunk, [0.22 * s, 1.6 * s, 0.22 * s], [x, 0.8 * s, z]);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25 * s, 0), mats.leaves);
  crown.position.set(x, 2.3 * s, z);
  crown.rotation.set(s, s * 2, 0);
  parent.add(crown);
}

function outside(scene, mats) {
  const g = new THREE.Group();
  scene.add(g);

  const ground = plane(g, mats.lawn, [700, 700], [60, 0, 0], [-Math.PI / 2, 0]);
  ground.renderOrder = -1;

  // Ground floor: pale render; upper floor: dark timber, cantilevered over the door.
  box(g, mats.render, [12, 3.4, 9], [0, 1.7, 0]);
  box(g, mats.timber, [8, 3, 8.4], [-2, 4.9, 0.8]);
  box(g, mats.trim, [12.4, 0.16, 9.4], [0, 3.44, 0]);
  box(g, mats.trim, [8.4, 0.18, 8.8], [-2, 6.48, 0.8]);

  const windows = [];
  // Big living-room window with mullions.
  windows.push(plane(g, glowing(C.marigold, 0), [4.6, 2.6], [3.1, 1.7, 4.51]));
  for (const x of [0.8, 2.33, 3.86, 5.4]) box(g, mats.trim, [0.08, 2.7, 0.1], [x, 1.7, 4.55]);
  box(g, mats.trim, [4.7, 0.1, 0.1], [3.1, 3.02, 4.55]);
  box(g, mats.trim, [4.7, 0.1, 0.1], [3.1, 0.38, 4.55]);
  // Upper window strip and a small side window.
  windows.push(plane(g, glowing(C.marigold, 0), [5.2, 1.2], [-3, 4.95, 5.01]));
  windows.push(plane(g, glowing("#ffd98a", 0), [0.9, 1.6], [6.01, 1.8, -1.5], [0, Math.PI / 2]));
  windows.push(plane(g, glowing("#ffd98a", 0), [1.6, 1], [-6.01, 5, 0.5], [0, -Math.PI / 2]));

  // The front door: marigold, hinged on its left edge.
  const hinge = new THREE.Group();
  hinge.position.set(-3.2, 0, 4.52);
  g.add(hinge);
  const door = box(hinge, mats.door, [1.4, 2.5, 0.07], [0.7, 1.25, 0.035]);
  box(door, mats.trim, [0.05, 0.42, 0.05], [0.52, 0, 0.07]);
  plane(g, glowing("#fff1d0", 1.4), [1.4, 2.5], [-2.5, 1.25, 4.505]);
  const doorLight = new THREE.PointLight("#ffd28a", 0, 7, 1.5);
  doorLight.position.set(-2.5, 1.4, 5.4);
  g.add(doorLight);
  box(g, mats.trim, [0.1, 2.6, 0.12], [-3.25, 1.3, 4.55]);
  box(g, mats.trim, [0.1, 2.6, 0.12], [-1.75, 1.3, 4.55]);
  box(g, mats.trim, [1.6, 0.1, 0.12], [-2.5, 2.55, 4.55]);
  box(g, mats.trim, [3.1, 0.14, 1.6], [-2.4, 2.98, 5.3]);
  const plate = new THREE.MeshBasicMaterial({map: plateTexture("Udit Mishra")});
  plane(g, plate, [0.72, 0.27], [-1.05, 1.62, 4.52]);
  box(g, mats.step, [2.2, 0.16, 1], [-2.5, 0.08, 5.1]);
  box(g, mats.step, [2.6, 0.08, 1], [-2.5, 0.04, 6]);

  // Porch lamp.
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), glowing("#ffe2a6", 2));
  lamp.position.set(-1.45, 2.55, 4.62);
  g.add(lamp);
  const porch = new THREE.PointLight("#ffbf5c", 9, 9, 1.6);
  porch.position.set(-2.1, 2.6, 5.6);
  g.add(porch);

  // Stepping stones, a low garden wall and trees.
  for (let i = 0; i < 9; i += 1) {
    const z = 7.2 + i * 1.35;
    box(g, mats.stone, [1.1, 0.06, 0.7], [-2.5 + Math.sin(i * 0.9) * 0.35 + i * 0.32, 0.03, z], Math.sin(i) * 0.12);
  }
  box(g, mats.render, [7, 0.7, 0.35], [-8.2, 0.35, 12.5]);
  box(g, mats.render, [8, 0.7, 0.35], [5.6, 0.35, 12.5]);
  [[-9, 6, 1.1], [-12, -3, 1.5], [9.5, 7, 1.2], [11, -4, 1.6], [-14, 14, 1], [15, 13, 1.3], [-4, -9, 1.7], [5, -10, 1.4]]
    .forEach(([x, z, s]) => tree(g, x, z, s, mats));

  return {group: g, hinge, windows, porch, doorLight};
}

function room(parent, mats, {x0, x1, z0, z1, h, openings = []}) {
  const w = x1 - x0, d = z0 - z1;
  const floor = plane(parent, mats.floor, [w, d], [(x0 + x1) / 2, 0, (z0 + z1) / 2], [-Math.PI / 2, 0]);
  floor.material = mats.floor.clone();
  floor.material.map = mats.floor.map.clone();
  floor.material.map.repeat.set(w / 2.4, d / 2.4);
  plane(parent, mats.ceiling, [w, d], [(x0 + x1) / 2, h, (z0 + z1) / 2], [Math.PI / 2, 0]);
  // Walls as boxes, split around openings. Each wall: [start, end] along its axis.
  const wallRun = (axis, fixed, from, to, normalSign) => {
    const holes = openings.filter(o => o.axis === axis && o.at === fixed).sort((a, b) => a.from - b.from);
    let cursor = from;
    const segs = [];
    for (const o of holes) {
      segs.push([cursor, o.from]);
      box(parent, mats.wall, axis === "x" ? [o.to - o.from, h - (o.top ?? h), 0.2] : [0.2, h - (o.top ?? h), o.to - o.from],
        axis === "x" ? [(o.from + o.to) / 2, ((o.top ?? h) + h) / 2, fixed] : [fixed, ((o.top ?? h) + h) / 2, (o.from + o.to) / 2]);
      cursor = o.to;
    }
    segs.push([cursor, to]);
    for (const [a, b] of segs) {
      if (Math.abs(b - a) < 0.01) continue;
      if (axis === "x") box(parent, mats.wall, [Math.abs(b - a), h, 0.2], [(a + b) / 2, h / 2, fixed + 0.1 * normalSign]);
      else box(parent, mats.wall, [0.2, h, Math.abs(b - a)], [fixed + 0.1 * normalSign, h / 2, (a + b) / 2]);
    }
  };
  wallRun("x", z0, x0, x1, 1);
  wallRun("x", z1, x0, x1, -1);
  wallRun("z", x0, z1, z0, -1);
  wallRun("z", x1, z1, z0, 1);
}

function pendant(parent, x, y, z) {
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 0.26, 20, 1, true), glowing("#ffcf7a", 1.3));
  shade.material.side = THREE.DoubleSide;
  shade.position.set(x, y, z);
  parent.add(shade);
  box(parent, lambert("#1c1650"), [0.015, 0.6, 0.015], [x, y + 0.42, z]);
}

function inside(scene, mats, content) {
  const g = new THREE.Group();
  scene.add(g);

  // Hallway with the four jobs on its left wall.
  room(g, mats, {x0: 98.5, x1: 101.5, z0: 3, z1: -14, h: 3.2, openings: [{axis: "x", at: -14, from: 98.6, to: 101.4, top: 2.7}]});
  plane(g, lambert("#211a8f"), [1.5, 15.2], [100, 0.006, -5.6], [-Math.PI / 2, 0]);
  plane(g, lambert(C.marigold), [1.62, 15.3], [100, 0.004, -5.6], [-Math.PI / 2, 0]);
  const frames = content.jobs.map((job, i) => {
    const {at, normal} = SPOTS.jobs[i];
    const r = yaw(normal);
    box(g, mats.frame, [0.06, 1.42, 1.08], [at[0] - 0.02, at[1], at[2]]);
    return plane(g, new THREE.MeshBasicMaterial({map: jobTexture(job)}), [0.96, 1.28], [at[0] + 0.02, at[1], at[2]], [0, r]);
  });
  [-1, -6, -11].forEach(z => pendant(g, 100, 2.6, z));
  const hallLight = new THREE.PointLight("#ffc46b", 10, 11, 1.4);
  hallLight.position.set(100.4, 2.6, -4);
  g.add(hallLight);
  const hallLight2 = new THREE.PointLight("#ffc46b", 9, 10, 1.4);
  hallLight2.position.set(100.4, 2.6, -11);
  g.add(hallLight2);
  // A bench and a plant on the right.
  box(g, mats.timber, [0.45, 0.42, 1.6], [101.2, 0.45, -7.4]);
  box(g, mats.trim, [0.4, 0.4, 0.4], [101.2, 0.2, -2.6]);
  const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), mats.leaves);
  leaf.position.set(101.2, 0.8, -2.6);
  g.add(leaf);

  // The lab: project screens on three walls, a desk, and the shield.
  room(g, mats, {
    x0: 94, x1: 106, z0: -14, z1: -24, h: 3.6,
    openings: [{axis: "x", at: -14, from: 98.5, to: 101.5, top: 2.7}, {axis: "z", at: 106, from: -23.6, to: -20.6, top: 2.7}]
  });
  const screens = {};
  for (const p of content.projects) {
    const s = SPOTS.screens[p.id];
    if (!s) continue;
    const [w, h] = s.small ? [0.82, 0.51] : [2.2, 1.375];
    const r = yaw(s.normal);
    const backing = box(g, mats.bezel, [w + 0.1, h + 0.1, 0.06], [s.at[0] - s.normal[0] * 0.03, s.at[1], s.at[2] - s.normal[2] * 0.03], r);
    backing.rotation.y = r;
    const mat = new THREE.MeshBasicMaterial({map: screenTexture(p, s.small), color: "#8f97c8"});
    screens[p.id] = plane(g, mat, [w, h], [s.at[0] + s.normal[0] * 0.005, s.at[1], s.at[2] + s.normal[2] * 0.005], [0, r]);
  }
  // Desk with the small monitor.
  box(g, mats.timber, [2.4, 0.06, 1.1], [100, 0.76, -20]);
  for (const [dx, dz] of [[-1.1, -0.45], [1.1, -0.45], [-1.1, 0.45], [1.1, 0.45]]) box(g, mats.trim, [0.05, 0.74, 0.05], [100 + dx, 0.37, -20 + dz]);
  box(g, mats.trim, [0.06, 0.32, 0.06], [100.4, 0.95, -19.65]);
  box(g, mats.bezel, [0.9, 0.58, 0.04], [100.4, 1.16, -19.59]);
  const deskLamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glowing("#ffd98a", 2));
  deskLamp.position.set(99.2, 1.25, -20.1);
  g.add(deskLamp);
  [[97, -17], [103, -17], [100, -21.5]].forEach(([x, z]) => pendant(g, x, 3.05, z));
  const labLight = new THREE.PointLight("#ffc46b", 14, 13, 1.4);
  labLight.position.set(100, 3, -17.5);
  g.add(labLight);
  const labLight2 = new THREE.PointLight("#b9c2ff", 7, 12, 1.4);
  labLight2.position.set(100, 2.6, -22);
  g.add(labLight2);

  // PromptShield: a hexagonal shield turning slowly over the desk.
  const shield = new THREE.Group();
  shield.position.set(...SPOTS.shield);
  g.add(shield);
  const hex = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.05, 8, 6), glowing(C.marigold, 1.6));
  hex.rotation.z = Math.PI / 6;
  shield.add(hex);
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.42, 6), new THREE.MeshBasicMaterial({color: C.marigold, transparent: true, opacity: 0.22, side: THREE.DoubleSide}));
  core.rotation.z = Math.PI / 6;
  shield.add(core);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 6), glowing(C.ice, 1.2));
  inner.rotation.z = Math.PI / 6;
  shield.add(inner);

  // Library: shelves of books on two walls, glass doors to the terrace.
  room(g, mats, {
    x0: 106, x1: 114, z0: -19, z1: -27, h: 3.4,
    openings: [{axis: "z", at: 106, from: -23.6, to: -20.6, top: 2.7}, {axis: "z", at: 114, from: -24.4, to: -21, top: 2.9}]
  });
  const books = [];
  const bookGeo = new THREE.BoxGeometry(1, 1, 1);
  const tones = [C.ultramarine, C.marigold, C.periwinkle, C.ice, "#3d3a8c", "#6a5cff", "#c9862a"].map(c => new THREE.Color(c));
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const shelves = [{z: -26.78, n: [0, 0, 1]}, {z: -19.22, n: [0, 0, -1]}];
  for (const {z, n} of shelves) {
    for (let level = 0; level < 5; level += 1) {
      const y = 0.25 + level * 0.6;
      box(g, mats.timber, [7.4, 0.04, 0.36], [110, y, z]);
      let x = 106.5;
      while (x < 113.4) {
        const w = 0.05 + rand() * 0.07, hgt = 0.34 + rand() * 0.18;
        if (rand() > 0.93) { x += 0.25; continue; }
        books.push({x: x + w / 2, y: y + 0.02 + hgt / 2, z: z + n[2] * 0.02, w, h: hgt, d: 0.26, c: tones[Math.floor(rand() * tones.length)]});
        x += w + 0.004;
      }
    }
  }
  const inst = new THREE.InstancedMesh(bookGeo, new THREE.MeshLambertMaterial(), books.length);
  const m4 = new THREE.Matrix4();
  books.forEach((b, i) => {
    m4.compose(new THREE.Vector3(b.x, b.y, b.z), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d));
    inst.setMatrixAt(i, m4);
    inst.setColorAt(i, b.c);
  });
  g.add(inst);
  box(g, lambert("#2a2190"), [1.6, 0.45, 0.8], [109.5, 0.25, -23]);
  const libLight = new THREE.PointLight("#ffc46b", 11, 10, 1.4);
  libLight.position.set(110, 2.8, -23);
  g.add(libLight);
  pendant(g, 110, 2.85, -23);
  // Glass doors (thin frames only; the glass is left out so the night shows through).
  for (const z of [-24.4, -22.7, -21]) box(g, mats.trim, [0.08, 2.9, 0.08], [114, 1.45, z]);

  // Terrace: a deck, a railing and a string of lights, looking out at far-off city lights.
  box(g, mats.deck, [8, 0.12, 7], [118, 0.06, -22.7]);
  box(g, mats.trim, [0.08, 0.05, 7], [121.9, 1.05, -22.7]);
  for (let z = -26; z <= -19.4; z += 0.9) box(g, mats.trim, [0.04, 1.05, 0.04], [121.9, 0.53, z]);
  const bulbs = new THREE.Group();
  for (let i = 0; i <= 14; i += 1) {
    const u = i / 14;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), glowing("#ffd27a", 2.2));
    b.position.set(114.4 + u * 7.4, 2.9 - Math.sin(u * Math.PI) * 0.5, -25.6 + u * 0.2);
    bulbs.add(b);
  }
  g.add(bulbs);
  const terraceLight = new THREE.PointLight("#ffb85a", 6, 9, 1.5);
  terraceLight.position.set(118, 2.6, -24);
  g.add(terraceLight);
  const city = new Float32Array(900);
  for (let i = 0; i < 300; i += 1) {
    city[i * 3] = 170 + rand() * 60;
    city[i * 3 + 1] = 0.3 + rand() * 2.2;
    city[i * 3 + 2] = -90 + rand() * 140;
  }
  const cityGeo = new THREE.BufferGeometry();
  cityGeo.setAttribute("position", new THREE.BufferAttribute(city, 3));
  g.add(new THREE.Points(cityGeo, new THREE.PointsMaterial({color: "#ffc061", size: 0.5, sizeAttenuation: true, fog: false})));
  [[128, -31, 1.4], [142, -12, 1.7], [133, -26, 1.2], [137, -6, 1.3]].forEach(([x, z, s]) => tree(g, x, z, s, mats));

  // Dust drifting in the warm light of the hall and the lab.
  const n = 260;
  const dust = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) {
    const inHall = i < 110;
    dust[i * 3] = inHall ? 98.7 + rand() * 2.6 : 94.5 + rand() * 11;
    dust[i * 3 + 1] = 0.3 + rand() * 2.6;
    dust[i * 3 + 2] = inHall ? 1 - rand() * 14.5 : -14.5 - rand() * 9;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dust, 3));
  const motes = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    map: glowTexture(), color: "#ffd9a0", size: 0.05, transparent: true, opacity: 0.7,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  g.add(motes);

  return {group: g, frames, screens, shield, motes};
}

function sky(scene) {
  const n = 900;
  const pos = new Float32Array(n * 3);
  let seed = 3;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i += 1) {
    const a = rand() * Math.PI * 2, e = 0.06 + rand() * 1.3, r = 260;
    pos.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({color: C.ice, size: 1.1, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8}));
  scene.add(stars);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTexture(), color: "#c9d4ff", fog: false, transparent: true, opacity: 0.55, depthWrite: false}));
  halo.scale.set(70, 70, 1);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(7, 40), new THREE.MeshBasicMaterial({color: "#f4f7ff", fog: false}));
  scene.add(halo, moon);
  return {stars, moon, halo};
}

export function buildHouse(scene, content) {
  const floorMap = planksTexture();
  const mats = {
    lawn: lambert("#14247a"),
    render: lambert("#d6defa"),
    timber: lambert("#3a2a7a"),
    trim: lambert("#151067"),
    door: lambert(C.marigold),
    step: lambert("#8e96d4"),
    stone: lambert("#6f78c4"),
    trunk: lambert("#22185c"),
    leaves: new THREE.MeshLambertMaterial({color: "#1d3a9a", flatShading: true}),
    wall: lambert("#e3e9fb"),
    ceiling: lambert("#c9d2f2"),
    floor: new THREE.MeshLambertMaterial({map: floorMap}),
    frame: lambert("#151067"),
    bezel: lambert("#0b0750"),
    deck: lambert("#5b3f2c")
  };
  const out = outside(scene, mats);
  const inn = inside(scene, mats, content);
  const s = sky(scene);
  return {...out, ...inn, ...s, materials: mats};
}

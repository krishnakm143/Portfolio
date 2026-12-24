import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";

export const INK = "#1c100b", WHITE = "#fffaf4", ORANGE = "#ff6a2b", RED = "#ff4433", BLUE = "#2d6bff", YELLOW = "#ffd02e", MINT = "#3ccf9e", LILAC = "#8f73ff";
export const QUARTER = Math.PI / 2;

export const paint = (color, o) => new THREE.MeshPhysicalMaterial({color, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, ...o});
export function part(parent, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 6, r);
export const ball = (r, n = 32) => new THREE.SphereGeometry(r, n, n / 2);
export const tube = (r, h, r2 = r, n = 40) => new THREE.CylinderGeometry(r, r2, h, n);
export const ring = (r, t, arc = 7) => new THREE.TorusGeometry(r, t, 16, 64, Math.min(arc, Math.PI * 2));

const UP = new THREE.Vector3(0, 1, 0), DIR = new THREE.Vector3();
export function stretch(mesh, a, b) {                      // stand a unit-high mesh between two points
  DIR.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  mesh.scale.y = DIR.length();
  mesh.quaternion.setFromUnitVectors(UP, DIR.normalize());
}
export function flat(points, depth, bevel = 0.05) {
  const s = new THREE.Shape();
  points(s);
  const g = new THREE.ExtrudeGeometry(s, {depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6, curveSegments: 32});
  g.center();
  return g;
}

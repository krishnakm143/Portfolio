import {Color, CustomBlending, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, OneFactor, ShaderChunk, SRGBColorSpace, Texture, Vector3, ZeroFactor} from "three";

// How the person of the form guide looks: skin, muscles under load, eyes, hair and gym clothes, all drawn by one material.

// Changes a piece of the library's shader. A piece that is not there means the library changed.
export function swap(text, from, to) {
  if (!text.includes(from)) throw new Error(`The shader has no "${from.slice(0, 60)}"`);
  return text.replace(from, () => to);
}

const NOISE = `
float dice(vec2 p) { p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float cloud(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dice(i), dice(i + vec2(1.0, 0.0)), f.x), mix(dice(i + vec2(0.0, 1.0)), dice(i + 1.0), f.x), f.y);
}
// Strands side by side, each a little different: 0 between two of them, up to 1 in the middle of one.
float strands(vec2 at, float wide) {
  float x = at.x / wide + (cloud(vec2(at.x * 0.9, at.y * 0.8)) - 0.5) * 0.7;
  float one = dice(vec2(floor(x), 3.0));
  float off = fract(x) * 2.0 - 1.0;
  return sqrt(max(0.0, 1.0 - off * off)) * (0.6 + 0.4 * one);
}
// Bundles of strands as fine as the picture can show, so they stay sharp near and do not flicker from afar.
float bundles(vec2 at, float finest) {
  float pixel = max(length(vec2(dFdx(at.x), dFdy(at.x))), 0.0001);
  float step = max(0.0, log2(pixel * 4.2 / finest));
  float size = finest * exp2(floor(step));
  return mix(strands(at, size), strands(at, size * 2.0), fract(step)) * (1.0 - smoothstep(0.5, 1.4, pixel));
}
float line(float value, float at, float wide) { float w = fwidth(value); return 1.0 - smoothstep(wide, wide + w * 1.5, abs(value - at)); }
float edge(float value, float at) { float w = fwidth(value) + 0.0001; return smoothstep(at - w, at + w, value); }
`;

export const LOOKS = {
  man: {main: "#24272e", second: "#ffcf33", top: "#24272e", sock: "#e8e9ec", shoe: "#d9dce2", trim: "#ffcf33", hair: "#17100c", line: 0, waist: 26, ankle: -58, band: 3.6, calm: 0},
  woman: {main: "#1f2a44", second: "#5ac8fa", top: "#2b6f8f", sock: "#e8e9ec", shoe: "#e7e9ee", trim: "#5ac8fa", hair: "#1c110b", line: 1, waist: 30, ankle: -77, band: 4.6, calm: 1}
};

export function skinMaterial({muscles, joints}, {relief, skin}, look) {
  const picture = (image, color) => {
    const texture = new Texture(image);
    Object.assign(texture, {anisotropy: 4, flipY: false, needsUpdate: true});
    if (color) texture.colorSpace = SRGBColorSpace;
    return {value: texture};
  };
  const list = () => ({value: Array.from({length: 12}, () => 0)});
  const [glow, helper, swell] = [list(), list(), list()];
  const uniforms = {
    glow, helper, swell, relief: picture(relief), skinMap: picture(skin, true), pulse: {value: 1}, breathe: {value: 0}, sweat: {value: 0}, blink: {value: 0}, bandWide: {value: look.band}, seam: {value: ["hipR", "kneeR", "ankleR"].map(name => new Vector3(...joints[name]))}, waistAt: {value: look.waist}, calm: {value: look.calm}, ankleAt: {value: look.ankle},
    ...Object.fromEntries(["main", "second", "top", "sock", "shoe", "trim", "hair"].map(name => [`${name}Color`, {value: new Color(look[name])}]))
  };
  const material = new MeshStandardMaterial({color: "#ffffff", roughness: 0.5, metalness: 0, side: DoubleSide});
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = [
      ["#include <common>", `#include <common>
attribute vec4 paintA; attribute vec4 paintB; attribute vec4 paintC; attribute vec2 flat2; attribute vec2 strand; attribute float worn;
uniform float swell[12]; uniform float breathe;
varying vec2 vFlat; varying vec2 vStrand; varying vec4 vA; varying vec4 vB; varying vec4 vC; varying vec3 vRest; varying float vWorn;`],
      ["#include <begin_vertex>", `#include <begin_vertex>
vA = paintA; vB = paintB; vC = paintC; vRest = position; vFlat = flat2; vStrand = strand; vWorn = worn;
// A muscle that shortens gets thicker, and the ribs rise with the breath.
float thick = dot(paintA * paintA, vec4(swell[0], swell[1], swell[2], swell[3])) + dot(paintB * paintB, vec4(swell[4], swell[5], swell[6], swell[7])) + dot(paintC.xy * paintC.xy, vec2(swell[8], swell[9]));
float ribs = exp(-pow((position.y - 38.0) / 17.0, 2.0)) * (1.0 - smoothstep(16.0, 20.0, abs(position.z))) * smoothstep(-6.0, 9.0, position.x);
transformed += normal * (thick + ribs * breathe);`]
    ].reduce((text, [from, to]) => swap(text, from, to), shader.vertexShader);
    shader.fragmentShader = [
      ["#include <common>", `#include <common>
uniform float glow[12]; uniform float helper[12]; uniform float pulse; uniform float sweat; uniform float blink; uniform float bandWide; uniform vec3 seam[3]; uniform float waistAt; uniform float ankleAt; uniform float calm;
uniform sampler2D relief; uniform sampler2D skinMap;
uniform vec3 mainColor; uniform vec3 secondColor; uniform vec3 topColor; uniform vec3 sockColor; uniform vec3 shoeColor; uniform vec3 trimColor; uniform vec3 hairColor;
varying vec2 vFlat; varying vec2 vStrand; varying vec4 vA; varying vec4 vB; varying vec4 vC; varying vec3 vRest; varying float vWorn;
float soft = 0.0;
${NOISE}`],
      // Light goes a little way into skin and comes out redder, so the shadow does not begin at once.
      ["#include <lights_physical_pars_fragment>", swap(ShaderChunk.lights_physical_pars_fragment, "vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );", `vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
		vec3 wrap = vec3( 0.34, 0.17, 0.12 ) * soft;
		irradiance = mix( irradiance, saturate( ( dot( geometryNormal, directLight.direction ) + wrap ) / ( 1.0 + wrap ) ) * directLight.color, step( 0.01, soft ) );`)],
      ["#include <color_fragment>", SURFACE.replace("CHEST", muscles.indexOf("chest"))],
      ["#include <normal_fragment_maps>", `
        vec3 p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition);
        vec2 u1 = dFdx(vFlat), u2 = dFdy(vFlat);
        vec3 q1 = cross(p2, normal), q2 = cross(normal, p1);
        vec3 tan = q1 * u1.x + q2 * u2.x, bit = q1 * u1.y + q2 * u2.y;
        float size = inversesqrt(max(max(dot(tan, tan), dot(bit, bit)), 1e-20));
        vec2 tilt = (fine.xy * 2.0 - 1.0) * onSkin * (1.0 + 0.5 * heat * pulse);
        normal = normalize(tan * size * tilt.x + bit * size * tilt.y + normal * sqrt(max(0.05, 1.0 - dot(tilt, tilt))));
        // Fibres, folds and seams stand out from the surface.
        vec3 r1 = cross(p2, normal), r2 = cross(normal, p1);
        float turn = dot(p1, r1);
        vec3 slope = sign(turn) * (dFdx(rise) * r1 + dFdy(rise) * r2);
        normal = normalize(abs(turn) * normal - slope * min(1.0, 1.2 * abs(turn) / max(length(slope), 1e-9)));`],
      ["#include <roughnessmap_fragment>", "float roughnessFactor = rough;"],
      // Dark hair shines less than skin.
      ["#include <lights_physical_fragment>", `#include <lights_physical_fragment>
        float shine = 1.0 - 0.75 * isStrand - 0.9 * isLash;
        material.specularColor *= shine; material.specularColorBlended *= shine; material.specularF90 *= shine;`],
      ["#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += ember;"]
    ].reduce((text, [from, to]) => swap(text, from, to), shader.fragmentShader);
  };
  return {
    material,
    // `work` is a list of muscles, the first ones doing most of the work, or an object that says how much each one works.
    light(work, main = 1) {
      muscles.forEach((name, i) => {
        glow.value[i] = Array.isArray(work) ? Number(work.includes(name)) : work[name] ?? 0;
        helper.value[i] = Array.isArray(work) ? Number(work.indexOf(name) >= main) : 0;
      });
    },
    set({pulse = 1, bulge = {}, breath = 0, sweat = 0, blink = 0}) {
      muscles.forEach((name, i) => { swell.value[i] = look.calm && name === "chest" ? 0 : bulge[name] ?? 0; });
      for (const [key, value] of Object.entries({pulse, breathe: breath, sweat, blink})) uniforms[key].value = value;
    }
  };
}

// Every kind of surface: what colour it has, how rough it is, how it rises and how it glows.
const SURFACE = `
  float kind = floor(vC.w * 5.0 + 0.5);
  vec2 run = vStrand * 64.0;
  float worn = vWorn * 16.0;
  vec3 fine = texture2D(relief, vFlat).xyz;
  float isSkin = 1.0 - step(0.5, kind), isShoe = step(1.5, kind) * step(kind, 2.5), isStrand = step(2.5, kind) * step(kind, 3.5), isLash = step(3.5, kind) * step(kind, 4.5), isEye = step(4.5, kind);
  float tight = isSkin * edge(worn, 0.0);
  float onSkin = isSkin;
  float hollow = vC.z * mix(1.0, mix(0.42, 1.0, fine.z), isSkin);

  // How much each muscle works here, and if it leads or helps.
  float m[10];
  m[0] = vA.x; m[1] = vA.y; m[2] = vA.z; m[3] = vA.w; m[4] = vB.x; m[5] = vB.y; m[6] = vB.z; m[7] = vB.w; m[8] = vC.x; m[9] = vC.y;
  float fibre = bundles(vec2(run.x, run.y), 0.3);
  float heat = 0.0, aid = 0.0;
  for (int i = 0; i < 10; i++) {
    float own = smoothstep(0.2, 0.52, m[i] + (fibre - 0.5) * 0.14) * glow[i];
    if (own > heat) { heat = own; aid = helper[i]; }
  }
  heat *= isSkin;

  // Skin.
  vec3 bare = texture2D(skinMap, vFlat).rgb;
  vec3 body = bare * pow(vec3(max(hollow, 0.02)), vec3(1.0, 1.25, 1.34));
  float rough = mix(0.56, 0.36, sweat) + 0.12 * (cloud(vFlat * 900.0) - 0.5);
  float rise = 0.0;

  // A working muscle: red fibres with pale tendons at both ends. The ones that help are orange.
  float ends = 1.0 - smoothstep(0.02, 0.13, run.y / 8.0) * (1.0 - smoothstep(0.87, 0.98, run.y / 8.0));
  vec3 deep = mix(vec3(0.26, 0.010, 0.010), vec3(0.42, 0.085, 0.012), aid);
  vec3 bright = mix(vec3(0.72, 0.045, 0.030), vec3(0.88, 0.24, 0.035), aid);
  vec3 meat = mix(deep, bright, smoothstep(0.05, 0.95, fibre * 0.8 + 0.2 * hollow));
  meat = mix(meat, vec3(0.74, 0.46, 0.36), ends * 0.55 * smoothstep(0.35, 0.8, fibre));
  meat *= mix(0.3, 1.0, smoothstep(0.1, 0.9, hollow));
  float shown = heat * (0.7 + 0.3 * pulse);
  vec3 ember = vec3(0.0);

  // Tight clothes, with a seam along the edge.
  float upper = step(waistAt, vRest.y), low = 1.0 - step(ankleAt, vRest.y);
  vec3 cloth = mix(mix(mainColor, topColor, upper), sockColor, low);
  float weave = cloud(vRest.xy * 9.0 + vRest.zz * 7.0);
  float hem = tight * (1.0 - edge(worn, 0.9));
  cloth *= 0.84 + 0.22 * weave;
  // A stripe down the outer side of the leg, and a wide band at the waist.
  float legs = (1.0 - upper) * (1.0 - low);
  vec3 leg = vRest.y > seam[1].y ? mix(seam[1], seam[0], min(1.0, (vRest.y - seam[1].y) / (seam[0].y - seam[1].y))) : mix(seam[2], seam[1], max(0.0, (vRest.y - seam[2].y) / (seam[1].y - seam[2].y)));
  float band = legs * step(5.0, vRest.y) * (1.0 - edge(worn, bandWide));
  float stripe = legs * (1.0 - band) * step(leg.z, abs(vRest.z)) * line(vRest.x - leg.x, 0.0, 0.8);
  cloth = mix(cloth, secondColor * 0.85, stripe);
  cloth = mix(cloth, cloth * 1.5 + 0.004, band);
  float ribs = max(low, band) * (0.5 + 0.5 * sin(atan(vRest.z - sign(vRest.z) * leg.z * low, vRest.x - leg.x * low) * mix(150.0, 60.0, low)));
  cloth = mix(cloth, cloth * 0.55, hem * step(0.62, worn));
  cloth = mix(cloth, cloth * 1.25 + 0.012, hem * (1.0 - step(0.62, worn)));
  body = mix(body, cloth * mix(0.35, 1.0, smoothstep(0.05, 0.85, hollow)), tight);
  rough = mix(rough, 0.82, tight);
  rise += tight * weave * 0.012 + ribs * tight * 0.02 + 0.09 * tight * smoothstep(0.0, 0.5, worn);

  // Muscles shine through cloth, softer than through skin.
  float veil = mix(1.0, 0.72 - 0.4 * band - 0.3 * stripe, tight) * (1.0 - low * tight);
  // Under a top the chest looks the same up to its edge, where the bare skin begins.
  veil = min(veil, mix(1.0, 0.7, calm * smoothstep(0.05, 0.3, m[CHEST])));
  body = mix(body, meat, shown * veil);
  rise += shown * fibre * mix(0.04, 0.02, tight);
  rough = mix(rough, 0.46, shown * (1.0 - tight));
  ember += mix(vec3(1.0, 0.045, 0.02), vec3(1.0, 0.30, 0.02), aid) * shown * veil * (0.012 + 0.15 * pulse * pulse) * (0.35 + 0.9 * fibre);

  // Trainers: rubber, a foam sole with grooves, knitted cloth, a dark band along the side, laces, and a tab at the heel.
  if (isShoe > 0.5) {
    float up = run.x, along = run.y, across = (vFlat.x - 0.5) * 16.0, beside = abs(across);
    vec2 knit = vec2(along * 9.5, (up * 0.75 + beside) * 3.6);
    float loops = (1.0 - smoothstep(0.35, 0.9, length(fwidth(knit)))) * (0.5 + 0.5 * sin(knit.x * 6.283) * sin(knit.y * 6.283 + floor(knit.x) * 3.1416));
    float sole = 1.0 - edge(up, 4.0);
    vec3 dark = shoeColor * 0.09;
    body = shoeColor * (0.72 + 0.28 * loops + 0.1 * cloud(knit * 0.4));
    rise += loops * 0.035;
    // The toe cap and the counter at the heel are one smooth piece each.
    float cap = max(edge(along, 8.55 + beside * 0.09), 1.0 - edge(along + max(0.0, up - 6.0) * 0.16, 1.9));
    body = mix(body, shoeColor * 0.62, cap * (1.0 - sole));
    // The band runs from the sole at the ball of the foot up to the laces.
    float sweep = along - 3.6 - (12.5 - up) * 0.3;
    float bands = (line(sweep, 0.0, 0.2) + line(sweep, 0.75, 0.2)) * step(4.0, up) * step(2.3, beside);
    body = mix(body, trimColor * 0.8, min(1.0, bands));
    float throat = edge(along, 3.3) * (1.0 - edge(along, 6.2)) * (1.0 - edge(beside, 2.0 - 0.12 * along)) * step(4.0, up);
    body = mix(body, dark, throat);
    float lace = throat * edge(sin(along * 9.4 + beside * 0.7), 0.05);
    body = mix(body, vec3(0.8), lace);
    rise += lace * 0.2;
    // The soft edge around the ankle.
    float collar = edge(up, 11.6 - 0.3 * along) * (1.0 - edge(along, 3.3));
    body = mix(body, dark, collar);
    body = mix(body, trimColor * 0.85, line(across, 0.0, 0.8) * (1.0 - edge(along, 0.16)) * step(4.6, up));
    body = mix(body, vec3(0.74, 0.75, 0.76), sole);
    body *= 1.0 - 0.45 * sole * smoothstep(3.3, 3.95, up);
    body = mix(body, trimColor * 0.7, sole * line(up, 1.5, 0.3) * (1.0 - edge(along, 6.4)));
    body = mix(body, vec3(0.025), sole * (1.0 - edge(up, 0.8)));
    body *= mix(0.3, 1.0, vC.z);
    rough = mix(mix(0.88, 0.55, cap), 0.62, sole);
  }

  if (isLash > 0.5) {
    if (strands(vec2(run.x, 0.0), 0.34) < 0.42 * (1.0 - smoothstep(0.05, 0.4, fwidth(run.x)))) discard;
    body = vec3(0.004);
  }

  // Hair that lies on its own: the knot.
  float lock_ = bundles(run, 0.22);
  body = mix(body, hairColor * (0.35 + 1.1 * lock_) * vC.z, isStrand);
  rise += isStrand * lock_ * 0.05;
  rough = mix(rough, 0.48, isStrand);

  // Eyes: white, a brown ring with fine rays, the pupil, and a lid that closes now and then.
  if (isEye > 0.5) {
    float far = length(run), turned = atan(run.y, run.x);
    vec3 white = mix(vec3(0.60, 0.55, 0.50), vec3(0.5, 0.24, 0.18), smoothstep(0.75, 1.5, abs(run.x)) * 0.7);
    vec3 iris = mix(vec3(0.13, 0.055, 0.02), vec3(0.035, 0.014, 0.006), smoothstep(0.3, 0.6, far)) * (0.7 + 0.7 * cloud(vec2(turned * 9.0, far * 3.0)));
    body = mix(white, iris, 1.0 - edge(far, 0.6));
    body = mix(body, vec3(0.004), 1.0 - edge(far, 0.25));
    body *= 1.0 - 0.75 * smoothstep(0.1, 0.8, run.y);
    float lid = edge(run.y, 1.0 - 2.1 * blink);
    body = mix(body, bare * 0.62, lid * step(0.02, blink));
    rough = mix(0.07, 0.6, lid * step(0.02, blink));
  }
  onSkin *= 1.0 - tight * 0.6;
  soft = isSkin * (1.0 - tight) * (1.0 - 0.5 * shown);
  diffuseColor.rgb *= body;
`;

// Hair in thin layers, one above the other. Each layer keeps only the points where a strand is long enough.
export function hairMaterial(look) {
  const uniforms = {hairColor: {value: new Color(look.hair)}, tied: {value: look.line}};
  const material = new MeshStandardMaterial({color: "#ffffff", roughness: 0.5, metalness: 0, side: DoubleSide, alphaToCoverage: true});
  // Where hair covers something, the picture stays as solid as before. Otherwise the green shape would shine through it.
  Object.assign(material, {blending: CustomBlending, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor});
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = [
      ["#include <common>", "#include <common>\nattribute vec2 strand; attribute vec3 hair;\nvarying vec2 vStrand; varying vec3 vHair;"],
      ["#include <begin_vertex>", "#include <begin_vertex>\nvStrand = strand; vHair = hair;"]
    ].reduce((text, [from, to]) => swap(text, from, to), shader.vertexShader);
    shader.fragmentShader = [
      ["#include <common>", `#include <common>
uniform vec3 hairColor; uniform float tied;
varying vec2 vStrand; varying vec3 vHair;
${NOISE}`],
      ["#include <color_fragment>", `
  float level = vHair.x, inside = vHair.y * 5.0 - 1.0;
  vec2 run = vStrand * 64.0;
  float combed = bundles(run, 0.2);
  // Short hair ends unevenly, tied hair lies in one sheet.
  float grown = mix((0.3 + 0.7 * combed) * (0.5 + 0.35 * cloud(vec2(run.x * 1.6, run.y * 0.7)) + 0.3 * cloud(vec2(run.x * 0.5, run.y * 0.4))), 0.35 + 0.65 * combed, tied);
  // Thin at the hairline, dense inside.
  grown *= smoothstep(-0.15, 0.9, inside + (grown - 0.5) * 0.5);
  float w = max(fwidth(grown), 0.02);
  float here = smoothstep(level * 0.92 - w, level * 0.92 + w, grown);
  if (here < 0.12) discard;
  diffuseColor.a = here;
  diffuseColor.rgb *= hairColor * (0.25 + 1.0 * level) * (0.6 + 0.8 * grown);`],
      ["#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.62, 0.42, grown);"],
      ["#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.specularColor *= 0.3; material.specularColorBlended *= 0.3; material.specularF90 = 0.16;"]
    ].reduce((text, [from, to]) => swap(text, from, to), shader.fragmentShader);
  };
  return material;
}

// The right form, shown as a green shape behind the mistake: bright at the rim, so its outline reads well.
export function shadeOfRight() {
  const material = new MeshBasicMaterial({color: "#ffffff"});
  material.onBeforeCompile = shader => {
    shader.vertexShader = swap(swap(shader.vertexShader, "#include <common>", "#include <common>\nvarying vec3 vTurn;"), "#include <begin_vertex>", "#include <begin_vertex>\nvTurn = transformedNormal;");
    // A little behind the person, so that it only shows where the two are apart.
    shader.vertexShader = swap(shader.vertexShader, "#include <project_vertex>", "#include <project_vertex>\ngl_Position = projectionMatrix * vec4(mvPosition.xy * (1.0 - 5.0 / mvPosition.z), mvPosition.z - 5.0, 1.0);");
    shader.fragmentShader = swap(swap(shader.fragmentShader, "#include <common>", "#include <common>\nvarying vec3 vTurn;"),
      "#include <color_fragment>", "float rim = pow(1.0 - abs(normalize(vTurn).z), 1.6);\ndiffuseColor.rgb = mix(vec3(0.03, 0.30, 0.13), vec3(0.25, 1.0, 0.5), rim);");
  };
  return material;
}

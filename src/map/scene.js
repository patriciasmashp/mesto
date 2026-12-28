import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import city from "../../data/map/city.json";
import outer from "../../data/map/outer.json";
import outerClassRoads from "../../data/map/outer-roads-classed.json";
import clean from "../../data/map/building-clean.json";
import { createTraffic } from "./traffic.js";
const V = (...v) => new T.Vector3(...v);
const clamp = T.MathUtils.clamp;
export function createCityScene({ mobile, reduce }) {
  const mapScene = new T.Scene();
  const cleanSkip = new Set(clean.skip);
  const selectedSet = new Set(city.markers.map((m) => m.index));
  const markerInfo = [];
  const bg = new T.Color("#0d1828");
  mapScene.background = bg;
  mapScene.fog = new T.FogExp2(bg, 0.013);
  mapScene.add(new T.HemisphereLight("#c1d9ff", "#3e4b66", 1.9));
  const light = new T.DirectionalLight("#d1e0ff", 2.1);
  light.position.set(-12, 23, 12);
  mapScene.add(light);
  function pruneWalls(g, id) {
    const keys = clean.avoid[id];
    if (!keys?.length) return g;
    const keySet = new Set(keys), p = g.attributes.position, n = g.attributes.normal;
    const keep = [];
    for (let i = 0; i < p.count; i += 3) {
      let drop = false;
      if (Math.abs(n.getY(i)) < 0.2) {
        const set = /* @__PURE__ */ new Set();
        for (let k = 0; k < 3; k++) set.add(Math.round(p.getX(i + k) * 1e3) + "," + Math.round(p.getZ(i + k) * 1e3));
        if (set.size === 2) {
          const [a, b] = [...set].sort();
          drop = keySet.has(a + "|" + b);
        }
      }
      if (!drop) keep.push(i, i + 1, i + 2);
    }
    if (keep.length === p.count) return g;
    const out = new T.BufferGeometry();
    for (const [name, attr] of Object.entries(g.attributes)) {
      const a = new attr.array.constructor(keep.length * attr.itemSize);
      let q = 0;
      for (const i of keep) for (let k = 0; k < attr.itemSize; k++) a[q++] = attr.array[i * attr.itemSize + k];
      out.setAttribute(name, new T.BufferAttribute(a, attr.itemSize, attr.normalized));
    }
    g.dispose();
    return out;
  }
  function nightAttrib(g, h, seed) {
    const arr = new Float32Array(g.attributes.position.count * 2), n = Math.sin(seed * 17.139 + 1.23) * 0.5 + 0.5;
    for (let i = 0; i < arr.length; i += 2) {
      arr[i] = h;
      arr[i + 1] = n;
    }
    g.setAttribute("nightMeta", new T.BufferAttribute(arr, 2));
    return g;
  }
  function nightFacadeMaterial(mat) {
    const strength = { value: 1 };
    mat.userData.nightStrength = strength;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uNightStrength = strength;
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 nightMeta; varying vec3 vNightPos; varying vec3 vNightNorm; varying vec2 vNightMeta;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvNightPos=position;vNightNorm=normal;vNightMeta=nightMeta;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vNightPos; varying vec3 vNightNorm; varying vec2 vNightMeta; uniform float uNightStrength;").replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
 float side=1.0-smoothstep(0.10,0.65,abs(vNightNorm.y));
 float life=smoothstep(.12,.65,vNightMeta.y);
 float heightMask=smoothstep(.025,.12,vNightMeta.x);
 float vertical=clamp(vNightPos.y/max(vNightMeta.x,.08),0.0,1.0);
 float wash=.65+.35*exp(-vertical*2.2);float glow=side*heightMask*(.013+life*.155)*wash*uNightStrength;
 vec3 tint=mix(vec3(1.0,.62,.29),vec3(.69,.78,1.0),smoothstep(.72,.99,vNightMeta.y)*.65);
 totalEmissiveRadiance+=glow*tint;
 `);
    };
    mat.customProgramCacheKey = () => "kontur-night-facade-v1";
    return mat;
  }
  const palette = ["#354961", "#435971", "#2c405b", "#42536b", "#34465c", "#4f6279"].map((c) => nightFacadeMaterial(new T.MeshStandardMaterial({ color: c, roughness: 0.92 })));
  const modelMat = new T.MeshStandardMaterial({ color: "#58748a", metalness: 0.05, roughness: 0.7 });
  const ground = new T.Mesh(new T.PlaneGeometry(360, 360), new T.MeshStandardMaterial({ color: "#15263b", roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.035;
  mapScene.add(ground);
  function shape(a) {
    const s = new T.Shape();
    for (let i = 0; i < a.length; i += 2) {
      i ? s.lineTo(a[i], -a[i + 1]) : s.moveTo(a[i], -a[i + 1]);
    }
    s.closePath();
    return s;
  }
  function flatGroup(group, y, material) {
    const gs = [];
    for (const a of group) {
      if (a.length < 6) continue;
      try {
        const g = new T.ShapeGeometry(shape(a));
        g.rotateX(-Math.PI / 2);
        g.translate(0, y, 0);
        gs.push(g);
      } catch {
      }
    }
    if (gs.length) {
      const g = mergeGeometries(gs, false);
      gs.forEach((q) => q.dispose());
      if (g) mapScene.add(new T.Mesh(g, material));
    }
  }
  const parkMat = new T.MeshStandardMaterial({ color: "#1d383e", roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), waterMat = new T.MeshStandardMaterial({ color: "#183750", roughness: 0.54, metalness: 0.12, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 });
  flatGroup(city.parks, 2e-3, parkMat);
  flatGroup(city.water, 0.018, waterMat);
  const roadColors = ["#b27849", "#986a4c", "#57515b", "#254862"];
  const mapRoads = [...city.roads, ...outerClassRoads];
  for (let kind = 0; kind < 4; kind++) {
    const vv = [];
    for (const [k, a] of mapRoads) {
      if (k !== kind) continue;
      const width = [0.09, 0.065, 0.037, 0.026][kind], y = [0.026, 0.024, 0.022, 0.02][kind];
      for (let i = 0; i < a.length - 2; i += 2) {
        const x = a[i], z = a[i + 1], u = a[i + 2], w = a[i + 3], dx = u - x, dz = w - z, d = Math.hypot(dx, dz);
        if (d < 5e-4) continue;
        const nx = -dz / d * width / 2, nz = dx / d * width / 2;
        vv.push(x + nx, y, z + nz, x - nx, y, z - nz, u + nx, y, w + nz, u + nx, y, w + nz, x - nx, y, z - nz, u - nx, y, w - nz);
      }
    }
    if (vv.length) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(vv, 3));
      g.computeVertexNormals();
      mapScene.add(new T.Mesh(g, new T.MeshStandardMaterial({ color: roadColors[kind], roughness: 1, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -(4 - kind), emissive: kind === 0 ? "#d18b45" : kind === 1 ? "#b3703d" : "#000000", emissiveIntensity: kind === 0 ? 1.65 : kind === 1 ? 0.98 : 0 })));
    }
  }
  const landLayers = [-0.025, -9e-3, -0.017], districtMats = ["#182b42", "#1b343c", "#263348"].map((color, k) => new T.MeshStandardMaterial({ color, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -[1, 3, 2][k] }));
  for (let k = 0; k < 3; k++) flatGroup(outer.land.filter((x) => x[0] === k).map((x) => x[1]), landLayers[k], districtMats[k]);
  flatGroup(outer.water, 0.014, waterMat);
  function roadHalo(lines, width, alpha, tint) {
    const v = [], uv = [];
    for (const a of lines) for (let i = 0; i < a.length - 2; i += 2) {
      const x = a[i], z = a[i + 1], u = a[i + 2], w = a[i + 3], dx = u - x, dz = w - z, d = Math.hypot(dx, dz);
      if (d < 3e-3) continue;
      const nx = -dz / d * width / 2, nz = dx / d * width / 2, y = 0.036;
      v.push(x + nx, y, z + nz, x - nx, y, z - nz, u + nx, y, w + nz, u + nx, y, w + nz, x - nx, y, z - nz, u - nx, y, w - nz);
      uv.push(0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1);
    }
    if (!v.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    const mat = new T.ShaderMaterial({ uniforms: { tint: { value: new T.Color(tint) }, opacity: { value: alpha } }, vertexShader: "varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}", fragmentShader: "uniform vec3 tint;uniform float opacity;varying vec2 vUV;void main(){float x=(vUV.x-.5)*5.0;float a=exp(-x*x)*opacity;gl_FragColor=vec4(tint,a);}", transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
    mapScene.add(new T.Mesh(g, mat));
  }
  roadHalo(mapRoads.filter((x) => x[0] === 0).map((x) => x[1]), 0.48, 0.55, "#ffc079");
  roadHalo(mapRoads.filter((x) => x[0] === 1).map((x) => x[1]), 0.36, 0.4, "#ffc185");
  roadHalo(mapRoads.filter((x) => x[0] === 2).map((x) => x[1]), 0.16, 0.11, "#ffc188");
  const traffic = createTraffic({ mapScene, mobile, reduce });
  const outGeo = [];
  let outerIndex = 0;
  for (const [oi, [h, a]] of outer.buildings.entries()) {
    if (a.length < 6 || cleanSkip.has("o" + oi)) continue;
    try {
      let g = new T.ExtrudeGeometry(shape(a), { depth: h, bevelEnabled: false, steps: 1 });
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0.01, 0);
      g = pruneWalls(g, "o" + oi);
      nightAttrib(g, h, ++outerIndex + 5e3);
      outGeo.push(g);
    } catch {
    }
  }
  if (outGeo.length) {
    const g = mergeGeometries(outGeo, false);
    outGeo.forEach((q) => q.dispose());
    if (g) mapScene.add(new T.Mesh(g, nightFacadeMaterial(new T.MeshStandardMaterial({ color: "#2d455d", roughness: 0.95 }))));
  }
  function windowGrid(h, a) {
    const edges = [];
    let area = 0;
    for (let j = 0; j < a.length; j += 2) {
      const k = (j + 2) % a.length;
      area += a[j] * a[k + 1] - a[k] * a[j + 1];
    }
    const sign = area > 0 ? 1 : -1, floors = Math.max(2, Math.min(40, Math.round(h / 0.0378))), floor = h / floors;
    for (let j = 0; j < a.length; j += 2) {
      const k = (j + 2) % a.length, x = a[j], z = a[j + 1], u = a[k], w = a[k + 1], dx = u - x, dz = w - z, L = Math.hypot(dx, dz);
      if (L < 0.038) continue;
      const nx = sign * dz / L, nz = -sign * dx / L, normal = V(nx, 0, nz), cols = Math.max(1, Math.min(30, Math.round(L / 0.057))), step = L / cols;
      edges.push({ L, normal, cols, step, floors, floor });
    }
    return edges;
  }
  const buckets = Array.from({ length: 6 }, () => []);
  for (let i = 0; i < city.buildings.length; i++) {
    const [h, k, a] = city.buildings[i];
    if (a.length < 6 || cleanSkip.has("c" + i)) continue;
    try {
      let g = new T.ExtrudeGeometry(shape(a), { depth: h, bevelEnabled: false, steps: 1, curveSegments: 1 });
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0.01, 0);
      g = pruneWalls(g, "c" + i);
      nightAttrib(g, h, i + 1);
      if (selectedSet.has(i)) {
        const m = new T.Mesh(g, nightFacadeMaterial(modelMat.clone()));
        m.name = "showcase-" + i;
        mapScene.add(m);
      } else buckets[k]?.push(g);
    } catch {
    }
  }
  for (let i = 0; i < buckets.length; i++) {
    if (!buckets[i].length) continue;
    const g = mergeGeometries(buckets[i], false);
    for (const q of buckets[i]) q.dispose();
    if (g) mapScene.add(new T.Mesh(g, palette[i]));
  }
  for (const [i, m] of city.markers.entries()) {
    const [h, , a] = city.buildings[m.index], c = m.center, edges = windowGrid(h, a);
    const best = edges.slice().sort((x, y) => y.L * (0.55 + 0.45 * (y.normal.x + y.normal.z) / 1.414) - x.L * (0.55 + 0.45 * (x.normal.x + x.normal.z) / 1.414))[0];
    if (!best) throw Error("No facade edge for project " + i);
    const row = Math.min(best.floors - 1, Math.floor(best.floors * 0.59)), col = Math.min(best.cols - 1, Math.floor(best.cols * 0.5));
    const low = 0.01 + (row + 0.18) * best.floor, high = low + best.floor * 0.64;
    const left = (col + 0.17) * best.step, right = (col + 0.83) * best.step, trim = Math.min(4e-3, best.step * 0.08), trimY = Math.min(3e-3, best.floor * 0.08);
    const ww = right - trim - (left + trim), wh = high - trimY - (low + trimY);
    const ring = new T.Mesh(new T.RingGeometry(0.105, 0.12, 48), new T.MeshBasicMaterial({ color: "#ffc17e", transparent: true, opacity: 0.8, side: T.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(c[0], h + 0.022, c[1]);
    mapScene.add(ring);
    markerInfo.push({ center: V(c[0], h + 0.32, c[1]), normal: best.normal.clone(), h, ring, grid: { row, col, floors: best.floors, cols: best.cols, ww, wh } });
  }
  function select(index) {
    markerInfo.forEach((m, i) => {
      m.ring.material.opacity = i === index ? 1 : 0.42;
    });
  }
  function updateMarkers({ zoom, selected, pulseAge }) {
    const t = clamp(pulseAge / 1500, 0, 1);
    const wave = 1 - Math.pow(1 - t, 2);
    markerInfo.forEach((m, i) => {
      m.ring.visible = zoom < 0.48;
      const active = i === selected;
      const scale = 1 + (active && !reduce ? 1.45 * Math.sin(Math.PI * t) * wave : 0);
      m.ring.scale.setScalar(scale);
      m.ring.material.opacity = active ? t < 1 ? 0.85 + 0.15 * Math.sin(Math.PI * t) : 0.97 : 0.28;
    });
  }
  function diagnostics(index) {
    return {
      cleanedMap: JSON.stringify({ removed: clean.skip.length, target: cleanSkip.has("c1586"), duplicates: clean.detail }),
      windowGrid: JSON.stringify(markerInfo[index].grid),
      facades: "none",
      portalMeshes: "0"
    };
  }
  const markers = markerInfo.map(({ center, normal, h }) => ({ center, normal, h }));
  return { scene: mapScene, markers, traffic, select, updateMarkers, diagnostics };
}

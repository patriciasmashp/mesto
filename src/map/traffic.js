import * as T from "three";
import city from "../../data/map/city.json";
const clamp = T.MathUtils.clamp;
export function createTraffic({ mapScene, mobile, reduce }) {
  const trafficRoutes = city.roads.filter(([kind, a]) => kind === 0 || kind === 1).map(([kind, a]) => {
    const cumulative = [0];
    for (let i = 0; i < a.length - 2; i += 2) cumulative.push(cumulative.at(-1) + Math.hypot(a[i + 2] - a[i], a[i + 3] - a[i + 1]));
    return { a, kind, cumulative, length: cumulative.at(-1) };
  }).filter((q) => q.length > 1.15);
  const rand = (n) => {
    let v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const totalTraffic = mobile ? 42 : 86, trafficCars = [];
  const routesByWeight = trafficRoutes.map((q) => Math.min(5, q.length) * (q.kind === 0 ? 1.9 : 1));
  const totalWeight = routesByWeight.reduce((a, b) => a + b, 0);
  for (let i = 0; i < totalTraffic; i++) {
    let k = rand(i + 27) * totalWeight, r = 0;
    while (r < routesByWeight.length - 1 && k > routesByWeight[r]) {
      k -= routesByWeight[r++];
    }
    const route = trafficRoutes[r];
    trafficCars.push({ route, phase: rand(i + 284) * route.length, speed: 0.16 + rand(i + 541) * 0.13, sign: i % 2 ? 1 : -1 });
  }
  const trafficGeometry = new T.BufferGeometry(), trafficPosition = new Float32Array(totalTraffic * 4 * 3), trafficAlpha = new Float32Array(totalTraffic * 4), trafficSize = new Float32Array(totalTraffic * 4), trafficColor = new Float32Array(totalTraffic * 4 * 3);
  for (let i = 0; i < totalTraffic; i++) for (let j = 0; j < 4; j++) {
    const k = i * 4 + j;
    trafficSize[k] = [0.23, 0.21, 0.15, 0.11][j];
    trafficColor.set([[1, 0.94, 0.75], [1, 0.71, 0.37], [1, 0.66, 0.3], [1, 0.64, 0.27]][j], k * 3);
  }
  trafficGeometry.setAttribute("position", new T.BufferAttribute(trafficPosition, 3).setUsage(T.DynamicDrawUsage));
  trafficGeometry.setAttribute("aAlpha", new T.BufferAttribute(trafficAlpha, 1).setUsage(T.DynamicDrawUsage));
  trafficGeometry.setAttribute("aSize", new T.BufferAttribute(trafficSize, 1));
  trafficGeometry.setAttribute("aTint", new T.BufferAttribute(trafficColor, 3));
  const trafficMaterial = new T.ShaderMaterial({
    uniforms: { uViewport: { value: 900 } },
    vertexShader: "attribute float aAlpha;attribute float aSize;attribute vec3 aTint;varying float vAlpha;varying vec3 vTint;uniform float uViewport;void main(){vAlpha=aAlpha;vTint=aTint;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uViewport*projectionMatrix[1][1]/(max(0.01,-mv.z)*2.0),2.1,13.0);}",
    fragmentShader: "varying float vAlpha;varying vec3 vTint;void main(){vec2 p=(gl_PointCoord-.5)*2.0;float r=dot(p,p);float glow=exp(-r*4.5);float core=exp(-r*16.0);float opacity=(glow*.52+core*.48)*vAlpha*(1.0-smoothstep(.72,1.0,r));if(opacity<.012)discard;gl_FragColor=vec4(vTint,opacity);}",
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: T.NormalBlending,
    toneMapped: false
  });
  const trafficLights = new T.Points(trafficGeometry, trafficMaterial);
  trafficLights.name = "moving-road-traffic";
  trafficLights.frustumCulled = false;
  mapScene.add(trafficLights);
  let trafficEnabled = !reduce, trafficClock = 0, lastTrafficNow = 0, trafficFrameCount = 0;
  function sampleTraffic(route, along, out) {
    const d = clamp(along, 0, route.length), { a, cumulative } = route;
    let j = 0;
    while (j < cumulative.length - 2 && d > cumulative[j + 1]) j++;
    const x = a[2 * j], z = a[2 * j + 1], dx = a[2 * j + 2] - x, dz = a[2 * j + 3] - z, len = Math.max(1e-5, cumulative[j + 1] - cumulative[j]), t = (d - cumulative[j]) / len;
    out.x = x + dx * t;
    out.z = z + dz * t;
    out.dx = dx / len;
    out.dz = dz / len;
  }
  const sample = { x: 0, z: 0, dx: 0, dz: 0 };
  function update({ now, visible, zoom, force = false, viewportHeight }) {
    const show = trafficEnabled && visible && zoom < 0.49;
    if (!show) {
      const changed = trafficLights.visible;
      trafficLights.visible = false;
      document.body.dataset.trafficVisible = "false";
      lastTrafficNow = now;
      return changed;
    }
    if (!force && trafficLights.visible && now - lastTrafficNow < (mobile ? 65 : 46)) return false;
    trafficClock += Math.min(0.18, Math.max(0, (now - lastTrafficNow) / 1e3));
    lastTrafficNow = now;
    trafficLights.visible = true;
    document.body.dataset.trafficVisible = "true";
    trafficMaterial.uniforms.uViewport.value = viewportHeight || 900;
    const offsets = [0.036, -0.035, -0.09, -0.145], alphas = [1, 0.98, 0.55, 0.29];
    trafficCars.forEach((car, i) => {
      const { route, sign } = car, full = (car.phase + trafficClock * car.speed) % route.length, at = sign === 1 ? full : route.length - full;
      const fade = clamp(Math.min(at, route.length - at) / 0.19, 0, 1);
      for (let j = 0; j < 4; j++) {
        const k = i * 4 + j, d = at + offsets[j] * sign;
        sampleTraffic(route, d, sample);
        const lane = (route.kind === 0 ? 0.023 : 0.018) * sign;
        trafficPosition[k * 3] = sample.x - sample.dz * lane;
        trafficPosition[k * 3 + 1] = 0.055;
        trafficPosition[k * 3 + 2] = sample.z + sample.dx * lane;
        trafficAlpha[k] = fade * alphas[j] * (1 - T.MathUtils.smoothstep(zoom, 0.32, 0.49)) * (d < 0 || d > route.length ? 0 : 1);
      }
    });
    trafficGeometry.attributes.position.needsUpdate = true;
    trafficGeometry.attributes.aAlpha.needsUpdate = true;
    document.body.dataset.trafficFrame = String(++trafficFrameCount);
    document.body.dataset.trafficCount = String(trafficCars.length);
    return true;
  }
  function updateTrafficStatus() {
    document.body.dataset.traffic = trafficEnabled ? "on" : "off";
  }
  function toggle() {
    trafficEnabled = !trafficEnabled;
    updateTrafficStatus();
  }
  updateTrafficStatus();
  return { update, toggle };
}

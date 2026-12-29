import * as T from "three";
import { createTouchGestures } from "../ui/touch-gestures.js";
const $ = (q) => document.querySelector(q), clamp = T.MathUtils.clamp;
export function createPanoramaTour({ renderer, canvas, mobile, reduce, onProjectPins }) {
  const scene = new T.Scene();
  scene.background = new T.Color("#35362e");
  const camera = new T.PerspectiveCamera(mobile ? 72 : 62, 1, 0.035, 120);
  const textures = /* @__PURE__ */ new Map();
  let mesh = null, active = false, loadEpoch = 0, startYaw = 0, startPitch = 0, yaw = 0, pitch = 0, drag = null, needsRender = true;
  async function prepare(project) {
    const epoch = ++loadEpoch;
    if (!textures.has(project.id)) {
      const pending = new T.TextureLoader().loadAsync(project.panorama.url).then((texture2) => {
        texture2.colorSpace = T.SRGBColorSpace;
        texture2.generateMipmaps = true;
        texture2.minFilter = T.LinearMipmapLinearFilter;
        texture2.magFilter = T.LinearFilter;
        texture2.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
        return texture2;
      }).catch((error) => {
        textures.delete(project.id);
        throw error;
      });
      textures.set(project.id, pending);
    }
    const [texture] = await Promise.all([textures.get(project.id), new Promise((resolve) => setTimeout(resolve, reduce ? 0 : 340))]);
    if (epoch !== loadEpoch) return false;
    if (mesh) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    const geometry = new T.SphereGeometry(30, 80, 48);
    geometry.scale(-1, 1, 1);
    mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ map: texture, toneMapped: false }));
    scene.add(mesh);
    startYaw = project.panorama.yaw;
    startPitch = project.panorama.pitch;
    reset();
    return true;
  }
  function orient() {
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    needsRender = true;
  }
  function reset() {
    camera.position.set(0, 0, 0);
    yaw = startYaw;
    pitch = startPitch;
    orient();
    camera.fov = innerWidth < innerHeight ? 76 : 62;
    camera.updateProjectionMatrix();
  }
  function zoom(delta) {
    if (!active) return;
    camera.fov = clamp(camera.fov + delta, 30, 95);
    camera.updateProjectionMatrix();
    needsRender = true;
  }
  function activate() {
    active = true;
    renderer.render(scene, camera);
    needsRender = true;
  }
  function cancel() {
    loadEpoch++;
    active = false;
    touchGestures.clear();
    drag = null;
    delete document.body.dataset.tourFov;
  }
  function resize(w, h) {
    camera.aspect = w / h;
    camera.fov = w < h ? 76 : 62;
    camera.updateProjectionMatrix();
    needsRender = true;
  }
  function updateFrame() {
    if (!active || !needsRender) return;
    renderer.render(scene, camera);
    onProjectPins(camera);
    document.body.dataset.tourFov = camera.fov.toFixed(2);
    needsRender = false;
  }
  $("#stage").addEventListener("wheel", (event) => {
    if (!active) return;
    event.preventDefault();
    zoom(event.deltaY * 0.035);
  }, { passive: false });
  $("#resetView").onclick = reset;
  $("#panoZoomIn").onclick = () => zoom(-8);
  $("#panoZoomOut").onclick = () => zoom(8);
  function rotateBy(dx, dy) {
    if (!active) return;
    yaw -= dx * 35e-4;
    pitch = clamp(pitch - dy * 35e-4, -1.54, 1.54);
    orient();
  }
  canvas.addEventListener("pointerdown", (event) => {
    if (!active || event.pointerType === "touch") return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!active || event.pointerType === "touch" || !drag || drag.id !== event.pointerId) return;
    rotateBy(event.clientX - drag.x, event.clientY - drag.y);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  const endDrag = (event) => {
    if (event.pointerType !== "touch" && drag?.id === event.pointerId) drag = null;
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("lostpointercapture", endDrag);
  window.addEventListener("blur", () => { drag = null; });
  const touchGestures = createTouchGestures({
    stage: $("#stage"),
    getOrigin: (target) => target === canvas ? canvas : null,
    canInteract: () => active,
    onStart: () => {},
    onPan: rotateBy,
    onPinchStart: () => {},
    onPinch: (delta) => zoom(-delta * 45),
    onEnd: () => {}
  });
  const physicalKey = (e) => ({ KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d" })[e.code] || e.key.toLowerCase();
  window.addEventListener("keydown", (e) => {
    if (!active) return;
    const k = physicalKey(e);
    if (!["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) return;
    e.preventDefault();
    yaw += ["a", "arrowleft"].includes(k) ? 0.09 : ["d", "arrowright"].includes(k) ? -0.09 : 0;
    pitch = clamp(pitch + (["w", "arrowup"].includes(k) ? 0.09 : ["s", "arrowdown"].includes(k) ? -0.09 : 0), -1.54, 1.54);
    orient();
  });
  return { prepare, activate, cancel, resize, updateFrame };
}

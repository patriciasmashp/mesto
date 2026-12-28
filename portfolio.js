import * as T from "three";
import { createMapController } from "./src/map/controller.js";
import { createPanoramaTour } from "./src/tour/viewer.js";
import { createGallery } from "./src/ui/gallery.js";
import { createTourDetails } from "./src/ui/tour-details.js";
import { createContact } from "./src/ui/contact.js";
const $ = (q) => document.querySelector(q);
const mobile = matchMedia("(max-width:850px)").matches || matchMedia("(pointer:coarse)").matches;
const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
const canvas = $("#scene");
let renderer, mode = "map", transitioning = false, transitionEpoch = 0, lastFrame = 0, caseScrollBeforeTour = 0;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: mobile ? "low-power" : "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.45));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.outputColorSpace = T.SRGBColorSpace;
} catch (error) {
  $("#loadingMap").textContent = "3D недоступно на этом устройстве";
  $("#error").style.display = "block";
  $("#error").textContent = "Выберите проект ниже. Для 3D понадобится браузер с WebGL.";
}
const gallery = createGallery({ mobile, onBack: restoreMap, onEnterTour: enterTour, onContact: (project) => contact.open(project) });
const details = createTourDetails({ onPhotos: (project) => gallery.showPhotos(project) });
const tour = createPanoramaTour({ renderer, canvas, mobile, reduce, onProjectPins: (camera) => details.position(camera) });
const map = createMapController({ renderer, canvas, mobile, reduce, isActive: () => mode === "map", isTransitioning: () => transitioning, gallery });
const contact = createContact({ mobile, onOpen: () => map.stopMotion(), onClose: () => map.invalidate() });
async function enterTour() {
  if (transitioning || mode !== "map" || !renderer) return;
  const project = map.current, epoch = ++transitionEpoch;
  caseScrollBeforeTour = $("#projectGallery").scrollTop;
  transitioning = true;
  $("#transitionTitle").textContent = project.address;
  $("#transitionStatus").textContent = "Загружаем фотосферу…";
  $("#transition").style.backgroundImage = 'url("' + project.image + '")';
  $("#transition").classList.add("show");
  try {
    if (!await tour.prepare(project) || epoch !== transitionEpoch || mode !== "map" || map.current !== project) return;
    gallery.hide(true);
    mode = "interior";
    document.body.dataset.mode = "interior";
    document.body.dataset.tourKind = "panorama";
    document.body.classList.remove("flight", "portalClose");
    document.body.classList.add("interior", "panoramaMode");
    $("#interiorUI .desktopHint").textContent = "Перетащите мышью, чтобы осмотреться · колесо — масштаб";
    $("#interiorUI .mobileHint").textContent = "Проведите пальцем, чтобы осмотреться · + / − — масштаб";
    $("#tourDetails").hidden = false;
    details.build(project);
    $("#flightProgress").style.width = "0%";
    tour.activate();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (epoch === transitionEpoch) $("#transition").classList.remove("show");
    }));
    transitioning = false;
  } catch (error) {
    if (epoch !== transitionEpoch) return;
    transitioning = false;
    map.showGallery();
    $("#transition").classList.remove("show");
    $("#error").style.display = "block";
    $("#error").textContent = "Не удалось загрузить фотосферу. Нажмите «Посмотреть тур» ещё раз.";
    console.error(error);
  }
}
function finishTour() {
  transitionEpoch++;
  tour.cancel();
  mode = "map";
  transitioning = false;
  document.body.classList.remove("panoramaMode", "interior", "flight", "portalClose");
  delete document.body.dataset.tourKind;
  document.body.dataset.mode = "map";
  details.close();
  $("#tourDetails").hidden = true;
  $("#transition").classList.remove("show");
  $("#error").style.display = "none";
  map.invalidate();
}
function restoreMap() { finishTour(); map.restore(); }
function returnToProject() {
  if (mode !== 'interior') return;
  finishTour();
  map.showGallery();
  document.querySelector('#projectGallery').scrollTop = caseScrollBeforeTour;
  document.querySelector('#galleryTour').focus({preventScroll:true});
}
$("#homeBrand").onclick = (e) => {
  e.preventDefault();
  restoreMap();
};
$("#resetMap").onclick = restoreMap;
$("#backMap").onclick = returnToProject;
window.addEventListener("keydown", (e) => {
  if (mode !== "interior" || e.key !== "Escape") return;
  if (gallery.lightboxOpen) gallery.closeLightbox();
  else if (details.isOpen) details.close();
  else returnToProject();
});
function resize() {
  if (!renderer) return;
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  map.resize(w, h);
  tour.resize(w, h);
}
window.addEventListener("resize", resize);
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastFrame || 16) / 1e3);
  lastFrame = now;
  if (mode === "map") map.updateFrame(now, dt);
  else tour.updateFrame();
}
document.body.dataset.mode = "map";
resize();
map.start();
if (renderer) requestAnimationFrame(frame);
if (new URLSearchParams(location.search).get("contact") === "1") {
  contact.open();
  history.replaceState(null, "", location.pathname + location.hash);
}

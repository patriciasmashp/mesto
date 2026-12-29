import * as T from "three";
import { projects, projectNumber, totalProjects } from "../catalog.js";
import { createCityScene } from "./scene.js";
import { createTouchGestures } from "../ui/touch-gestures.js";
const $ = (q) => document.querySelector(q), V = (...v) => new T.Vector3(...v), clamp = T.MathUtils.clamp;
export function createMapController({ renderer, canvas, mobile, reduce, isActive, isTransitioning, gallery }) {
  const city = createCityScene({ mobile, reduce });
  const mapCamera = new T.PerspectiveCamera(42, 1, 0.35, 160);
  const markerInfo = city.markers;
  let selected = 0, zoomProgress = 0, targetZoom = 0, autoFlight = false, needsRender = true, overviewDrag = null;
  const baseInitial = mobile ? V(11, 26, 27) : V(16, 21, 24);
  const baseTarget = mobile ? V(1, 0, 1.4) : V(-3.3, 0, 0.2);
  const overviewPosition = baseInitial.clone(), overviewTarget = baseTarget.clone();
  let curve, targetCurve;
  let introActive = !reduce, introStart = 0, introDuration = mobile ? 1550 : 2400, pulseStart = -1e4, lastMotionSelection = -1;
  const introVector = V(), introAxis = V(0, 1, 0);
  let idleOrbitEnabled = !reduce, lastOrbitNow = 0;
  function stopIdleOrbit() {
    idleOrbitEnabled = false;
    lastOrbitNow = 0;
    document.body.dataset.mapOrbit = "stopped";
  }
  function stopMapMotion() {
    stopMapIntro();
    stopIdleOrbit();
  }
  function updateIdleOrbit(now) {
    if (!idleOrbitEnabled || document.hidden || introActive || !isActive() || gallery.isShown || overviewDrag || zoomProgress > 5e-4 || targetZoom > 5e-4 || autoFlight || isTransitioning()) {
      lastOrbitNow = 0;
      return false;
    }
    if (!lastOrbitNow) {
      lastOrbitNow = now;
      return false;
    }
    if (now - lastOrbitNow < (mobile ? 65 : 46)) return false;
    const elapsed = Math.min(0.12, (now - lastOrbitNow) / 1e3);
    lastOrbitNow = now;
    introVector.copy(overviewPosition).sub(overviewTarget).applyAxisAngle(introAxis, elapsed * 45e-4);
    overviewPosition.copy(overviewTarget).add(introVector);
    makePath();
    document.body.dataset.mapOrbit = "running";
    return true;
  }
  const manualPosition = V(), manualTarget = V();
  let manualAnchor = 0, dragReturnTime = null, dragReturnFrom = 0, flightTime = null, flightFrom = 0;
  function beginDragReturn() {
    targetZoom = 0;
    if (dragReturnTime === null && zoomProgress > 5e-4) {
      dragReturnTime = performance.now();
      dragReturnFrom = zoomProgress;
    }
  }
  function cancelDragReturn() {
    dragReturnTime = null;
  }
  function manualWeight(a) {
    return a <= manualAnchor ? 1 : 1 - T.MathUtils.smoothstep(a, manualAnchor, Math.max(manualAnchor + 0.02, 0.66));
  }
  function clearManualPose() {
    manualPosition.set(0, 0, 0);
    manualTarget.set(0, 0, 0);
    manualAnchor = 0;
  }
  function pathPosition(a) {
    return curve.getPoint(a).addScaledVector(manualPosition, manualWeight(a));
  }
  function pathTarget(a) {
    return targetCurve.getPoint(a).addScaledVector(manualTarget, manualWeight(a));
  }
  function commitOverviewPose() {
    if (manualPosition.lengthSq() || manualTarget.lengthSq()) {
      overviewPosition.copy(pathPosition(0));
      overviewTarget.copy(pathTarget(0));
      clearManualPose();
      makePath();
    }
  }
  function introCamera(progress) {
    const t = clamp(progress, 0, 1), k = Math.pow(1 - t, 3);
    introVector.copy(overviewPosition).sub(overviewTarget).applyAxisAngle(introAxis, -0.29 * k).multiplyScalar(1 + 0.18 * k);
    mapCamera.position.copy(overviewTarget).add(introVector);
    mapCamera.lookAt(overviewTarget);
  }
  function stopMapIntro(preserve = true) {
    if (!introActive) return;
    introActive = false;
    document.body.dataset.mapIntro = "done";
    document.body.classList.remove("mapIntroRunning");
    if (preserve && isActive() && zoomProgress < 1e-3) {
      overviewPosition.copy(mapCamera.position);
      makePath();
    }
    needsRender = true;
  }
  function current() {
    return projects[selected];
  }
  function projectUI() {
    if (selected !== lastMotionSelection) {
      lastMotionSelection = selected;
      pulseStart = performance.now();
    }
    const project = current();
    $("#projectNo").textContent = "ПРОЕКТ " + projectNumber(selected) + " / " + totalProjects;
    $("#projectName").textContent = project.address;
    $("#projectDesc").textContent = project.description;
    const image = $("#thumb");
    if (image.getAttribute("src") !== project.image) image.src = project.image;
    $("#transitionTitle").textContent = project.address;
    $("#insideName").textContent = project.address;
    for (const el of document.querySelectorAll("[data-project]")) el.setAttribute("aria-pressed", String(+el.dataset.project === selected));
    city.select(selected);
    needsRender = true;
  }
  let mapPress = null;
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest?.("[data-project]");
    mapPress = b ? { b, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false } : null;
  }, true);
  document.addEventListener("pointermove", (e) => {
    if (mapPress && mapPress.id === e.pointerId && Math.hypot(e.clientX - mapPress.x, e.clientY - mapPress.y) > 9) mapPress.moved = true;
    const pin = e.target.closest?.("#pins .pin");
    if (pin && e.pointerType === "mouse" && idleOrbitEnabled && isActive() && !autoFlight && !overviewDrag && zoomProgress < 0.1) {
      stopMapMotion();
      choose(+pin.dataset.project);
    }
  }, true);
  document.addEventListener("pointercancel", (e) => {
    if (mapPress?.id === e.pointerId) mapPress.moved = true;
  }, true);
  function activateProject(i, e) {
    const moved = e.detail !== 0 && mapPress?.b === e.currentTarget && mapPress.moved;
    mapPress = null;
    if (moved || (e.detail !== 0 && e.currentTarget.closest("#pins") && touchGestures.suppressesClick()) || !isActive() || gallery.isShown || autoFlight || isTransitioning()) return;
    choose(i);
    fly();
  }
  projects.forEach((v, i) => {
    const b = document.createElement("button");
    b.className = "pin";
    b.dataset.project = i;
    b.setAttribute("aria-label", "Выбрать " + v.name);
    b.innerHTML = "<span>" + projectNumber(i) + "</span><b>" + v.address + "</b>";
    b.addEventListener("pointerenter", () => {
      if (!mobile && isActive() && !autoFlight && !overviewDrag && dragReturnTime === null && !idleOrbitEnabled && zoomProgress < 0.1) choose(i);
    });
    b.onclick = (e) => activateProject(i, e);
    $("#pins").append(b);
    const c = document.createElement("button");
    c.dataset.project = i;
    c.innerHTML = "<span>" + projectNumber(i) + '</span><span class="railName">' + v.address + "</span>";
    c.onclick = (e) => activateProject(i, e);
    $("#rail").append(c);
  });
  function makePath() {
    const m = markerInfo[selected], c = m.center, n = m.normal;
    const roof = V(c.x, m.h * 0.55, c.z);
    const upper = V(c.x + n.x * 5, Math.max(4.6, m.h + 4), c.z + n.z * 5), near = V(c.x + n.x * 2.7, m.h + 3.1, c.z + n.z * 2.7), end = V(c.x + n.x * 1.9, m.h + 2.65, c.z + n.z * 1.9);
    curve = new T.CatmullRomCurve3([overviewPosition, upper, near, end], false, "centripetal");
    targetCurve = new T.CatmullRomCurve3([overviewTarget, roof, roof, roof], false, "centripetal");
  }
  function showGallery() {
    if (gallery.isShown) return;
    touchGestures.clear();
    overviewDrag = null;
    gallery.show(current(), selected);
  }
  function hideGallery(immediate = false) {
    if (gallery.isShown) overviewDrag = null;
    gallery.hide(immediate);
  }
  function choose(i) {
    if (!isActive() || i === selected) return;
    stopMapMotion();
    cancelDragReturn();
    flightTime = null;
    hideGallery(true);
    if (zoomProgress < 1e-3) commitOverviewPose();
    else if (zoomProgress < 0.66) {
      overviewPosition.copy(pathPosition(zoomProgress));
      overviewTarget.copy(pathTarget(zoomProgress));
      clearManualPose();
    }
    selected = i;
    targetZoom = 0;
    zoomProgress = 0;
    autoFlight = false;
    makePath();
    projectUI();
  }
  function restore() {
    stopMapIntro(false);
    stopIdleOrbit();
    cancelDragReturn();
    flightTime = null;
    clearManualPose();
    touchGestures.clear();
    overviewDrag = null;
    hideGallery(true);
    overviewPosition.copy(baseInitial);
    overviewTarget.copy(baseTarget);
    autoFlight = false;
    zoomProgress = 0;
    targetZoom = 0;
    mapCamera.position.copy(overviewPosition);
    mapCamera.lookAt(overviewTarget);
    makePath();
    projectUI();
    needsRender = true;
  }
  function fly() {
    if (!isActive() || !renderer) return;
    stopMapMotion();
    cancelDragReturn();
    autoFlight = true;
    targetZoom = 1;
    if (reduce) {
      flightTime = null;
      zoomProgress = 1;
      showGallery();
      autoFlight = false;
    } else {
      flightTime = performance.now();
      flightFrom = zoomProgress;
    }
    needsRender = true;
  }
  $("#enter").onclick = fly;
  $("#stage").addEventListener("pointerdown", () => stopMapMotion(), { capture: true, passive: true });
  $("#stage").addEventListener("wheel", (e) => {
    stopMapMotion();
    if (gallery.isShown || e.target.closest?.("#projectGallery") || e.target.closest?.("#rail")) return;
    if (!isActive() || autoFlight || isTransitioning() || !renderer) return;
    e.preventDefault();
    if (dragReturnTime !== null) {
      cancelDragReturn();
      targetZoom = zoomProgress;
    }
    const step = clamp(-e.deltaY * 11e-4, -0.15, 0.15);
    targetZoom = clamp(targetZoom + step, 0, 1);
    needsRender = true;
  }, { passive: false });
  window.addEventListener("keydown", (e) => {
    if (isActive() && e.code === "Space" && document.activeElement?.tagName !== "BUTTON" && document.activeElement?.tagName !== "A") {
      e.preventDefault();
      city.traffic.toggle();
      needsRender = true;
    }
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  const canInteract = () => isActive() && !autoFlight && !isTransitioning() && !gallery.isShown;
  function beginOverviewDrag(e) {
    stopMapMotion();
    cancelDragReturn();
    targetZoom = zoomProgress;
    autoFlight = false;
    overviewDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, rotate: e.button === 2 || e.shiftKey };
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || !canInteract()) return;
    beginOverviewDrag(e);
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" || !canInteract() || !overviewDrag || overviewDrag.id !== e.pointerId) return;
    const dx = e.clientX - overviewDrag.x, dy = e.clientY - overviewDrag.y;
    overviewDrag.x = e.clientX;
    overviewDrag.y = e.clientY;
    moveOverview(dx, dy);
  });
  function moveOverview(dx, dy) {
    if (!overviewDrag || !canInteract()) return;
    if (Math.abs(dx) + Math.abs(dy) === 0) return;
    beginDragReturn();
    autoFlight = false;
    const a = clamp(zoomProgress, 0, 1), pos = pathPosition(a), target = pathTarget(a), off = pos.clone().sub(target);
    if (overviewDrag.rotate) {
      off.applyAxisAngle(introAxis, -dx * 8e-3);
      if (dy) {
        const r = off.length(), az = Math.atan2(off.z, off.x), elev = clamp(Math.asin(off.y / r) + dy * 3e-3, 0.12, 1.42), h = r * Math.cos(elev);
        off.set(h * Math.cos(az), r * Math.sin(elev), h * Math.sin(az));
      }
      pos.copy(target).add(off);
    } else {
      const right = V(off.z, 0, -off.x).normalize(), forward = V(off.x, 0, off.z).normalize(), strength = off.length() / Math.max(300, innerHeight) * 1.28;
      const delta = right.multiplyScalar(-dx * strength).addScaledVector(forward, -dy * strength);
      const old = target.clone();
      target.add(delta);
      target.x = clamp(target.x, -43, 43);
      target.z = clamp(target.z, -48, 48);
      pos.add(target.clone().sub(old));
    }
    manualAnchor = a;
    manualPosition.copy(pos).sub(curve.getPoint(a));
    manualTarget.copy(target).sub(targetCurve.getPoint(a));
    if (a < 1e-3) commitOverviewPose();
    needsRender = true;
  }
  const endDrag = (e) => {
    if (e.pointerType !== "touch" && overviewDrag?.id === e.pointerId) overviewDrag = null;
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("lostpointercapture", endDrag);
  window.addEventListener("blur", () => { overviewDrag = null; });
  const touchGestures = createTouchGestures({
    stage: $("#stage"), canInteract,
    getOrigin: (target) => target === canvas ? canvas : target.closest?.("#pins .pin"),
    onStart: beginOverviewDrag,
    onPan: moveOverview,
    onPinchStart: () => {
      overviewDrag = null;
      cancelDragReturn();
      targetZoom = zoomProgress;
    },
    onPinch: (delta) => {
      if (!renderer) return;
      targetZoom = clamp(targetZoom + delta * 0.6, 0, 1);
      needsRender = true;
    },
    onEnd: () => { overviewDrag = null; }
  });
  if (mobile) $("#mapHint").innerHTML = '<span class="dot"></span> Перетащите карту · Двумя пальцами — масштаб';
  function intersects(a, b, padding = 0) {
    return a.left < b.right + padding && a.right > b.left - padding &&
      a.top < b.bottom + padding && a.bottom > b.top - padding;
  }
  function protectContactButton(pins) {
    if (!mobile) return;
    const contact = $("#contactMain"), safe = contact.getBoundingClientRect();
    if (!safe.width || !safe.height || getComputedStyle(contact).visibility !== "visible") return;
    // Measure together after positioning all pins; don't make UI elements share the CTA hit area.
    const overlaps = pins.filter(pin => !pin.hidden).map(pin => ({
      pin,
      marker: intersects(pin.getBoundingClientRect(), safe, 8),
      label: intersects(pin.querySelector("b").getBoundingClientRect(), safe, 6)
    }));
    for (const { pin, marker, label } of overlaps) {
      if (marker) pin.hidden = true;
      pin.classList.toggle("contactLabelOverlap", label);
    }
  }
  function positionPins() {
    Object.assign(document.body.dataset, city.diagnostics(selected), {
      mapPosition: mapCamera.position.toArray().map((x) => x.toFixed(3)).join(","),
      mapZoom: zoomProgress.toFixed(4),
      mapTarget: pathTarget(zoomProgress).toArray().map((x) => x.toFixed(3)).join(",")
    });
    const show = zoomProgress < 0.48 && isActive();
    const w = window.innerWidth, h = window.innerHeight;
    const pins = [...$("#pins").children];
    markerInfo.forEach((m, i) => {
      const a = m.center.clone().project(mapCamera), b = pins[i];
      b.classList.remove("contactLabelOverlap");
      if (!show || a.z < -1 || a.z > 1 || Math.abs(a.x) > 1.05 || Math.abs(a.y) > 1.05) {
        b.hidden = true;
        return;
      }
      b.hidden = false;
      b.classList.toggle("labelLeft", (a.x * 0.5 + 0.5) * w > w - (mobile ? 85 : 180));
      b.classList.toggle("labelStart", mobile && (a.x * 0.5 + 0.5) * w < 85);
      b.style.left = (a.x * 0.5 + 0.5) * w + "px";
      b.style.top = (-a.y * 0.5 + 0.5) * h + "px";
    });
    protectContactButton(pins);
  }
  function resize(w, h) {
    mapCamera.aspect = w / h;
    mapCamera.fov = w < h ? 66 : 42;
    mapCamera.updateProjectionMatrix();
    needsRender = true;
  }
  function render(now) {
    city.updateMarkers({ zoom: zoomProgress, selected, pulseAge: now - pulseStart });
    renderer.toneMappingExposure = 1.02;
    renderer.render(city.scene, mapCamera);
    positionPins();
  }
  function updateFrame(now, dt) {
    if (!renderer || !isActive()) return;
    if (city.traffic.update({ now, visible: !document.hidden && !document.body.classList.contains("contactOpen") && !gallery.isShown, zoom: zoomProgress, force: needsRender, viewportHeight: renderer.domElement.height })) needsRender = true;
    if (introActive) {
      if (targetZoom > 0 || zoomProgress > 0 || overviewDrag) stopMapIntro();
      else if (now - introStart >= introDuration) stopMapIntro(false);
      else needsRender = true;
    }
    if (updateIdleOrbit(now)) needsRender = true;
    if (!reduce && zoomProgress < 0.48 && now - pulseStart < 1530) needsRender = true;
    if (flightTime !== null) {
      const t = clamp((now - flightTime) / (mobile ? 2350 : 2650), 0, 1);
      zoomProgress = flightFrom + (1 - flightFrom) * T.MathUtils.smoothstep(t, 0, 1);
      if (t === 1) {
        flightTime = null;
        zoomProgress = 1;
        autoFlight = false;
      }
      needsRender = true;
    } else if (dragReturnTime !== null) {
      const t = clamp((now - dragReturnTime) / 1120, 0, 1);
      zoomProgress = dragReturnFrom * (1 - T.MathUtils.smoothstep(t, 0, 1));
      if (t === 1) {
        cancelDragReturn();
        zoomProgress = 0;
      }
      needsRender = true;
    } else if (Math.abs(targetZoom - zoomProgress) > 5e-4) {
      zoomProgress += (targetZoom - zoomProgress) * (1 - Math.exp(-dt * (autoFlight ? 2.45 : 5.2)));
      needsRender = true;
    } else if (zoomProgress !== targetZoom) {
      zoomProgress = targetZoom;
      needsRender = true;
    }
    if (!overviewDrag && zoomProgress < 1e-3 && targetZoom === 0) commitOverviewPose();
    if (zoomProgress > 0.66 && (!autoFlight || zoomProgress >= 0.975)) showGallery();
    else if (zoomProgress < 0.56 && !isTransitioning()) hideGallery();
    if (!needsRender) return;
    const a = Math.min(1, zoomProgress);
    mapCamera.position.copy(pathPosition(a));
    mapCamera.lookAt(pathTarget(a));
    if (introActive && a === 0) introCamera((now - introStart) / introDuration);
    mapCamera.fov = (innerWidth < innerHeight ? 66 : 42) - a * 4;
    mapCamera.near = 1e-3 + Math.pow(1 - a, 2) * 0.35;
    mapCamera.far = a < 0.6 ? 160 : 70;
    mapCamera.updateProjectionMatrix();
    render(now);
    document.body.classList.toggle("flight", zoomProgress > 0.12);
    document.body.classList.toggle("portalClose", false);
    $("#flightProgress").style.width = zoomProgress * 100 + "%";
    needsRender = false;
  }
  function start() {
    makePath();
    projectUI();
    if (!renderer) return;
    mapCamera.position.copy(overviewPosition);
    mapCamera.lookAt(overviewTarget);
    introStart = performance.now();
    document.body.dataset.mapIntro = introActive ? "running" : "done";
    document.body.dataset.mapOrbit = idleOrbitEnabled ? "ready" : "stopped";
    if (introActive) {
      document.body.classList.add("mapIntroRunning");
      introCamera(0);
    }
    city.traffic.update({ now: introStart, visible: true, zoom: 0, force: true, viewportHeight: renderer.domElement.height });
    render(introStart);
    $("#loadingMap").hidden = true;
  }
  return {
    start,
    resize,
    updateFrame,
    restore,
    stopMotion: stopMapMotion,
    invalidate: () => {
      needsRender = true;
    },
    get current() {
      return current();
    },
    get selected() {
      return selected;
    },
    showGallery
  };
}

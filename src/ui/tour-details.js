import * as T from "three";
import { bi } from "../../portfolio-icons.js";
import { detailPrice } from "../catalog.js";
const $ = (q) => document.querySelector(q), V = (...v) => new T.Vector3(...v);
export function createTourDetails({ onPhotos }) {
  let currentProject;
  function closeDetail() {
    const panel = $("#detailPanel");
    if (panel) panel.hidden = true;
  }
  let tourPinsVisible = true;
  function syncTourPins() {
    document.body.classList.toggle("tourPinsHidden", !tourPinsVisible);
    const b = $("#toggleTourPins");
    b.setAttribute("aria-pressed", String(tourPinsVisible));
    b.setAttribute("aria-label", tourPinsVisible ? "Скрыть точки" : "Показать точки");
    b.innerHTML = bi(tourPinsVisible ? "eye" : "eye-slash") + "<span>Точки</span>";
    b.title = tourPinsVisible ? "Скрыть точки" : "Показать точки";
  }
  function buildTourPins(project) {
    currentProject = project;
    tourPinsVisible = true;
    syncTourPins();
    const pins = $("#tourPins");
    pins.replaceChildren();
    currentProject.details.forEach((item, i) => {
      const b = document.createElement("button");
      b.className = "tourPin";
      b.dataset.detail = i;
      const glyph = document.createElement("i");
      glyph.className = "pinGlyph";
      glyph.innerHTML = bi({ product: "tags", photo: "images", floor: "layers", wall: "info-circle", video: "play-circle", detail: "search" }[item.kind] || "info-circle");
      b.append(glyph);
      const label = document.createElement("span");
      label.textContent = item.object;
      b.append(label);
      b.setAttribute("aria-label", item.object);
      b.addEventListener("click", () => openProduct(i));
      pins.append(b);
    });
  }
  function positionTourPins(walkCamera) {
    document.body.dataset.walkPosition = walkCamera.position.toArray().map((x) => x.toFixed(3)).join(",");
    const points = currentProject.details, w = innerWidth, h = innerHeight;
    points.forEach((item, i) => {
      const b = $("#tourPins").children[i];
      if (!b) return;
      const a = V(...item.position).project(walkCamera);
      b.hidden = a.z < -1 || a.z > 1 || Math.abs(a.x) > 0.91 || Math.abs(a.y) > 0.88;
      if (!b.hidden) {
        b.style.left = (a.x * 0.5 + 0.5) * w + "px";
        b.style.top = (-a.y * 0.5 + 0.5) * h + "px";
      }
    });
  }
  function openProduct(i) {
    const items = currentProject.details, item = items[i];
    if (!item) return;
    const panel = $("#detailPanel"), tabs = $("#detailTabs"), body = $("#detailBody");
    panel.hidden = false;
    tabs.replaceChildren();
    items.forEach((v, n) => {
      const b = document.createElement("button");
      b.textContent = v.object;
      b.setAttribute("aria-pressed", String(n === i));
      b.onclick = () => openProduct(n);
      tabs.append(b);
    });
    body.replaceChildren();
    const h = document.createElement("h3");
    h.textContent = item.object;
    body.append(h);
    const imageButton = document.createElement("button");
    imageButton.className = "productImageButton";
    imageButton.setAttribute("aria-label", "Увеличить фотографию предмета");
    const img = document.createElement("img");
    img.src = "tours/" + item.file;
    img.alt = item.object + " на фотографии интерьера";
    imageButton.append(img);
    const loupe = document.createElement("i");
    loupe.innerHTML = bi("zoom-in");
    imageButton.append(loupe);
    imageButton.onclick = () => openProductPhoto(item);
    body.append(imageButton);
    const shop = document.createElement("p");
    shop.className = "productShop";
    shop.textContent = item.url ? "Похожий товар · " + item.store : "Деталь интерьера";
    body.append(shop);
    const title = document.createElement("h3");
    title.textContent = item.name;
    body.append(title);
    const p = document.createElement("p");
    p.textContent = item.spec;
    body.append(p);
    if (item.url) {
      const price = document.createElement("p");
      price.className = "productPrice";
      price.textContent = detailPrice(item);
      body.append(price);
      const link = document.createElement("a");
      link.className = "productLink";
      link.href = item.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Смотреть в " + item.store;
      link.insertAdjacentHTML("beforeend", bi("box-arrow-up-right"));
      body.append(link);
    }
    const note = document.createElement("small");
    note.className = "productNote";
    note.textContent = item.url ? "Подобран похожий товар, точная модель на снимке не подтверждена. Цена проверена 27.12.2026; уточняйте в магазине." : "Описание видимой детали; конструкция и материалы по фотографии не подтверждены.";
    body.append(note);
  }
  $("#closeDetails").onclick = closeDetail;
  $("#tourDetails").onclick = () => openProduct(0);
  $("#tourPhotos").onclick = () => {
    closeDetail();
    onPhotos(currentProject);
  };
  $("#toggleTourPins").onclick = () => {
    tourPinsVisible = !tourPinsVisible;
    syncTourPins();
    if (!tourPinsVisible) closeDetail();
  };
  function syncFull() {
    const b = $("#tourFullscreen");
    b.innerHTML = bi(document.fullscreenElement ? "fullscreen-exit" : "arrows-fullscreen");
    b.title = document.fullscreenElement ? "Выйти из полноэкранного режима" : "На весь экран";
    b.setAttribute("aria-label", b.title);
  }
  $("#tourFullscreen").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else return;
      syncFull();
    } catch (e) {
      console.warn("Fullscreen unavailable", e);
    }
  };
  document.addEventListener("fullscreenchange", syncFull);
  syncFull();
  function openProductPhoto(item) {
    const im = $("#productZoomImg");
    im.src = "tours/" + item.file;
    im.alt = item.object + " на фотографии интерьера";
    $("#productZoom").hidden = false;
    $("#productZoomClose").focus();
  }
  $("#productZoomClose").onclick = () => {
    $("#productZoom").hidden = true;
  };
  $("#productZoom").onclick = (e) => {
    if (e.target.id === "productZoom") $("#productZoom").hidden = true;
  };
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#productZoom").hidden) {
      e.stopImmediatePropagation();
      $("#productZoom").hidden = true;
    }
  }, true);
  return {
    build: buildTourPins,
    position: positionTourPins,
    close: closeDetail,
    get isOpen() {
      return !$("#detailPanel").hidden;
    }
  };
}

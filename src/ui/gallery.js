import { bi } from "../../portfolio-icons.js";
import { projectNumber, totalProjects, detailPrice } from "../catalog.js";
const $ = (q) => document.querySelector(q);
function renderSourceCredits(node, pictures) {
  node.replaceChildren();
  let lead = document.createElement("span");
  lead.textContent = "Фото-референсы · ";
  node.append(lead);
  pictures.forEach((v, i) => {
    if (i) node.append(document.createTextNode(" | "));
    const author = document.createElement("span");
    author.textContent = (v.author || "Источник") + " ";
    node.append(author);
    if (v.source) {
      const a = document.createElement("a");
      a.textContent = "Фото " + (i + 1);
      a.href = v.source;
      a.target = "_blank";
      a.rel = "noopener";
      node.append(a);
    }
    if (v.license) {
      const a = document.createElement("a");
      a.textContent = " · " + v.license;
      a.href = v.licenseUrl || v.source;
      a.target = "_blank";
      a.rel = "noopener";
      node.append(a);
    }
  });
}
export function createGallery({ mobile, onBack, onEnterTour, onContact }) {
  let galleryShown = false, galleryProject = "", galleryPictures = [], lightboxIndex = 0, hideGalleryTimer = 0;
  const metricsObserver = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => { for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add("caseMetricsReveal"); metricsObserver.unobserve(entry.target); } }, { root: $("#projectGallery"), threshold: 0.25 }) : null;
  const galleryViewport = $("#projectGallery");
  let progressFrame = 0;
  function updateReadProgress() {
    progressFrame = 0;
    const distance = galleryViewport.scrollHeight - galleryViewport.clientHeight;
    const progress = distance > 0 ? Math.min(1, Math.max(0, galleryViewport.scrollTop / distance)) : 0;
    galleryViewport.style.setProperty("--case-scroll", String(progress));
  }
  function queueReadProgress() { if (!progressFrame) progressFrame = requestAnimationFrame(updateReadProgress); }
  galleryViewport.addEventListener("scroll", queueReadProgress, { passive: true });
  window.addEventListener("resize", queueReadProgress, { passive: true });
  const sectionObserver = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.add("caseSectionReveal"); sectionObserver.unobserve(entry.target);
    }
  }, { root: galleryViewport, threshold: 0.12 }) : null;
  function storySection(label, body) {
    const section = document.createElement("section"), h = document.createElement("h4"), p = document.createElement("p");
    section.className = "caseStory"; h.textContent = label; p.textContent = body; section.append(h, p); return section;
  }
  function renderCase(pr) {
    const data = pr.study, node = $("#caseContent");
    sectionObserver?.disconnect(); node.replaceChildren();
    if (!data) return;
    const title = document.createElement("h3");
    title.className = "caseTitle";
    title.textContent = "О проекте";
    node.append(title);
    const p = document.createElement("p");
    p.className = "caseIntro";
    p.textContent = data.summary;
    node.append(p);
    if (data.brief) node.append(storySection('Задача', data.brief));
    if (data.approach) node.append(storySection('Как подойти к ремонту', data.approach));
    const stats = document.createElement("dl");
    stats.className = "caseStats";
    [["Площадь", data.scope], ["Бюджет", data.cost], ["Срок", data.term]].forEach(([label, value]) => {
      const cell = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value;
      cell.append(dt, dd);
      stats.append(cell);
    });
    const metrics = $("#caseMetrics"); metrics.replaceChildren(); const metricsHeader = document.createElement("div"); metricsHeader.className = "caseMetricsHeader"; metricsHeader.innerHTML = "<strong>Проект в цифрах</strong><small>Демо-расчёт</small>"; metrics.classList.remove("caseMetricsReveal"); metrics.append(metricsHeader, stats); metricsObserver?.unobserve(metrics); metricsObserver?.observe(metrics);
    const note = document.createElement("p");
    note.className = "caseNote";
    note.textContent = "Демонстрационный сценарий ремонта: адрес, площадь, смета и сроки условные. Фотографии Poly Haven показывают интерьер, а не выполненные здесь работы.";
    metrics.append(note);
    const columns = document.createElement("div");
    columns.className = "caseColumns";
    const work = document.createElement("section"), wh = document.createElement("h4"), ul = document.createElement("ul");
    wh.textContent = "Виды работ";
    work.append(wh);
    for (const x of data.works) {
      const li = document.createElement("li");
      li.textContent = x;
      ul.append(li);
    }
    work.append(ul);
    const complexity = document.createElement("section"), ch = document.createElement("h4"), cp = document.createElement("p");
    ch.textContent = "Сложность и решение";
    cp.textContent = data.challenge;
    complexity.append(ch, cp);
    columns.append(work, complexity);
    node.append(columns);
    if (data.result) { const result = storySection("Итог и приёмка", data.result); result.className = "caseResult"; node.append(result); }
    if (pr.details.length) {
      const list = document.createElement("div");
      list.className = "caseProducts";
      const heading2 = document.createElement("h4");
      heading2.textContent = "Материалы и предметы";
      list.append(heading2);
      const links = document.createElement("div");
      links.className = "caseProductGrid";
      for (const item of pr.details) {
        const row = document.createElement("div");
        row.className = "caseProduct";
        const img = document.createElement("img");
        img.src = "tours/" + item.file;
        img.alt = item.object;
        img.loading = "lazy";
        const description = document.createElement("div"), name = document.createElement("strong");
        name.textContent = item.object;
        description.append(name);
        const small = document.createElement("small");
        small.textContent = item.url ? item.name : "Деталь на фотографии";
        description.append(small);
        if (item.url) {
          const a = document.createElement("a");
          a.textContent = detailPrice(item) + " · " + item.store;
          a.href = item.url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          description.append(a);
        }
        row.append(img, description);
        links.append(row);
      }
      list.append(links);
      node.append(list);
    }
    const cta = document.createElement("div");
    cta.className = "caseOutro";
    const caption = document.createElement("p");
    caption.textContent = "Рассмотрите предметы и отделку в панораме.";
    const b = document.createElement("button");
    b.className = "caseTour";
    b.innerHTML = "Посмотреть интерьер " + bi("box-arrow-up-right");
    b.onclick = onEnterTour;
    cta.append(caption, b);
    node.append(cta);
    const contact = document.createElement("section");
    contact.className = "caseContact";
    const copy = document.createElement("div"), heading = document.createElement("h4"), desc = document.createElement("p");
    heading.textContent = "Хотите похожий ремонт?";
    desc.textContent = "Расскажите о вашем объекте и желаемых работах.";
    copy.append(heading, desc);
    const request = document.createElement("button");
    request.type = "button";
    request.className = "contactLaunch";
    request.innerHTML = 'Обсудить ремонт <span aria-hidden="true">↗</span>';
    request.addEventListener("click", () => onContact(pr));
    contact.append(copy, request);
    node.append(contact);
    for (const section of node.querySelectorAll(".caseTitle, .caseIntro, .caseStory, .caseColumns, .caseResult, .caseProducts, .caseOutro, .caseContact")) sectionObserver?.observe(section);
  }
  function setGalleryContent(pr, index) {
    if (galleryProject === pr.id) return;
    galleryProject = pr.id;
    galleryPictures = pr.photos;
    $("#galleryNo").textContent = "Объект " + projectNumber(index) + " / " + totalProjects;
    $("#galleryAddress").textContent = pr.study.title;
    $("#gallerySummary").textContent = pr.address + ", Екатеринбург";
    renderCase(pr);
    const g = $("#galleryPhotos");
    g.replaceChildren();
    galleryPictures.forEach((v, i) => {
      const b = document.createElement("button");
      b.className = "galleryPhoto";
      b.setAttribute("aria-label", "Открыть фото " + (i + 1));
      const im = document.createElement("img");
      im.src = v.src;
      im.alt = v.caption;
      im.decoding = "async";
      const label = document.createElement("span");
      label.textContent = v.caption;
      b.append(im, label);
      b.onclick = () => openLightbox(i);
      g.append(b);
    });
    if (pr.photos.length) renderSourceCredits($("#galleryCredit"), galleryPictures);
  }
  function openLightbox(i) {
    lightboxIndex = (i + galleryPictures.length) % galleryPictures.length;
    const pic = galleryPictures[lightboxIndex];
    $("#lightboxImg").src = pic.src;
    $("#lightboxImg").alt = pic.caption;
    $("#lightboxCaption").textContent = lightboxIndex + 1 + " / " + galleryPictures.length + " · " + pic.caption;
    $("#galleryLightbox").hidden = false;
  }
  function closeLightbox() {
    $("#galleryLightbox").hidden = true;
  }
  $("#lightboxClose").onclick = closeLightbox;
  $("#lightboxPrev").onclick = () => openLightbox(lightboxIndex - 1);
  $("#lightboxNext").onclick = () => openLightbox(lightboxIndex + 1);
  $("#galleryLightbox").addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowRight") openLightbox(lightboxIndex + 1);
    if (e.key === "ArrowLeft") openLightbox(lightboxIndex - 1);
  });
  $("#galleryLightbox").addEventListener("wheel", (e) => e.stopPropagation(), { passive: true });
  function show(pr, index) {
    if (galleryShown) return;
    clearTimeout(hideGalleryTimer);
    setGalleryContent(pr, index);
    galleryShown = true;
    $("#projectGallery").hidden = false;
    $("#projectGallery").scrollTop = 0;
    document.body.classList.add("galleryOpen");
    requestAnimationFrame(() => { $("#projectGallery").classList.add("galleryVisible"); queueReadProgress(); });
  }
  function hide(immediate = false) {
    const gallery = $("#projectGallery");
    if (!galleryShown) {
      if (immediate) {
        clearTimeout(hideGalleryTimer);
        closeLightbox();
        gallery.classList.remove("galleryVisible");
        gallery.hidden = true;
        document.body.classList.remove("galleryOpen");
      }
      return;
    }
    galleryShown = false;
    clearTimeout(hideGalleryTimer);
    closeLightbox();
    gallery.classList.remove("galleryVisible");
    document.body.classList.remove("galleryOpen");
    if (immediate) gallery.hidden = true;
    else hideGalleryTimer = setTimeout(() => {
      if (!galleryShown) gallery.hidden = true;
    }, 450);
  }
  $("#galleryBack").onclick = () => onBack();
  $("#projectGallery").addEventListener("click", (e) => {
    if (e.target.id === "projectGallery") onBack();
  });
  $("#galleryTour").onclick = () => onEnterTour();
  $("#galleryTourMobile").onclick = () => onEnterTour();
  $(".galleryShell").addEventListener("wheel", (e) => {
    if (mobile) e.stopPropagation();
  }, { passive: true });
  function showPhotos(pr) {
    galleryPictures = pr.photos;
    openLightbox(0);
  }
  return {
    show,
    hide,
    showPhotos,
    closeLightbox,
    get isShown() {
      return galleryShown;
    },
    get lightboxOpen() {
      return !$("#galleryLightbox").hidden;
    }
  };
}

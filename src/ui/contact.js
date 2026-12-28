const $ = (q) => document.querySelector(q);
export function validateContact(values) {
  const name = values.name.trim(), way = values.way.trim(), task = values.task.trim();
  const digits = way.replace(/[^0-9]/g, "");
  return { name, way, task, errors: {
    name: name.length >= 2 ? "" : "Укажите имя (не менее двух символов).",
    way: /^@[A-Za-z0-9_]{5,32}$/.test(way) || /^\+?[0-9() .-]+$/.test(way) && digits.length >= 7 && digits.length <= 15 ? "" : "Укажите действующий номер телефона или Telegram в формате @username.",
    task: task.length >= 5 ? "" : "Коротко опишите задачу (не менее пяти символов)."
  } };
}
export function createContact({ mobile, onOpen, onClose }) {
  const contactDialog = $("#contactDialog"), contactForm = $("#contactForm");
  let contactOpener = null, contactCase = "";
  function openContact(pr = null) {
    onOpen();
    contactOpener = document.activeElement;
    contactCase = pr ? pr.study.title + " (демонстрационный проект)" : "";
    $("#contactContext").hidden = !contactCase;
    $("#contactContext").textContent = contactCase ? "Интересует: " + contactCase : "";
    contactForm.reset();
    $("#contactWay").setCustomValidity("");
    $("#contactName").setCustomValidity("");
    $("#contactTask").setCustomValidity("");
    $("#contactDraftResult").hidden = true;
    $("#contactCopyStatus").textContent = "";
    $("#contactDraft").value = "";
    document.body.classList.add("contactOpen");
    contactDialog.showModal();
    $(".contactBody").scrollTop = 0;
    if (mobile) $("#contactHeading").focus({ preventScroll: true });
    else $("#contactName").focus({ preventScroll: true });
  }
  function closeContact() {
    if (contactDialog.open) contactDialog.close();
  }
  $("#contactMain").addEventListener("click", () => openContact());
  $("#contactClose").addEventListener("click", closeContact);
  contactDialog.addEventListener("click", (e) => {
    if (e.target !== contactDialog) return;
    const r = contactDialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeContact();
  });
  contactDialog.addEventListener("close", () => {
    document.body.classList.remove("contactOpen");
    if (contactOpener?.isConnected) contactOpener.focus();
    contactOpener = null;
    onClose();
  });
  for (const el of [$("#contactName"), $("#contactWay"), $("#contactTask")]) el.addEventListener("input", () => {
    el.setCustomValidity("");
    $("#contactDraftResult").hidden = true;
    $("#contactDraft").value = "";
    $("#contactCopyStatus").textContent = "";
  });
  contactForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const n = $("#contactName"), w = $("#contactWay"), t = $("#contactTask");
    const { name, way, task, errors } = validateContact({ name: n.value, way: w.value, task: t.value });
    n.setCustomValidity(errors.name);
    w.setCustomValidity(errors.way);
    t.setCustomValidity(errors.task);
    if (!contactForm.reportValidity()) return;
    $("#contactDraft").value = ["Заявка на ремонт", "Имя: " + name, "Контакт: " + way, "Задача: " + task, contactCase ? "Ориентир: " + contactCase : ""].filter(Boolean).join("\n");
    $("#contactDraftResult").hidden = false;
    $("#contactCopyStatus").textContent = "Черновик готов, данные никуда не отправлены.";
    $("#contactDraftResult").scrollIntoView({ block: "nearest" });
  });
  $("#contactCopy").addEventListener("click", async () => {
    const draft = $("#contactDraft");
    try {
      await navigator.clipboard.writeText(draft.value);
      $("#contactCopyStatus").textContent = "Черновик скопирован. Он не отправлен.";
    } catch {
      draft.focus();
      draft.select();
      $("#contactCopyStatus").textContent = "Текст выделен. Скопируйте его вручную.";
    }
  });
  return { open: openContact, close: closeContact };
}

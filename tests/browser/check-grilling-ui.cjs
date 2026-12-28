const path = require("path"), assert = require("assert/strict"), { chromium } = require("playwright-core");
const url = process.env.MESTO_TEST_URL || "http://127.0.0.1:4177/";
(async () => {
  const b = await chromium.launch({ ...(process.env.MESTO_CHROME ? { executablePath: process.env.MESTO_CHROME } : { channel: "chrome" }), headless: true, args: ["--enable-unsafe-swiftshader"] });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(4e4);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (e) => {
      if (e.type() === "error" && /shader|WebGL/i.test(e.text())) errors.push(e.text());
    });
    await p.goto(url);
    await p.waitForFunction(() => document.querySelector("#loadingMap").hidden && document.body.dataset.mapIntro === "done");
    assert.equal(await p.locator("#trafficToggle").count(), 0);
    assert.equal(await p.locator("body").getAttribute("data-traffic-visible"), "true");
    await p.screenshot({ path: "amber-traffic.png" });
    await p.mouse.move(800, 420);
    for (let n = 0; n < 4; n++) await p.mouse.wheel(0, -1e3);
    await p.waitForFunction(() => document.body.dataset.trafficVisible === "false");
    assert.equal(await p.locator("#projectGallery").isHidden(), true);
    console.log("TRAFFIC STOPS BEFORE GALLERY");
    for (let n = 0; n < 5; n++) await p.mouse.wheel(0, 1e3);
    await p.waitForFunction(() => document.body.dataset.trafficVisible === "true");
    console.log("TRAFFIC RETURNS AFTER ZOOM OUT");
    for (let i = 0; i < 3; i++) {
      await p.locator("#rail button").nth(i).click();
      await p.waitForFunction(() => document.querySelector("#projectGallery").classList.contains("galleryVisible"));
      await p.click("#galleryTour");
      await p.waitForFunction(() => document.body.dataset.tourKind === "panorama" && !document.querySelector("#transition").classList.contains("show"));
      await p.waitForTimeout(600);
      assert.equal(await p.locator(".tourPin svg.bi-tags").count(), 3);
      const aligned = await p.locator(".tourPin:visible").evaluateAll((bs) => bs.every((b2) => {
        const r = b2.getBoundingClientRect(), g = b2.querySelector("svg").getBoundingClientRect();
        return Math.abs(r.x + r.width / 2 - g.x - g.width / 2) < 0.6 && Math.abs(r.y + r.height / 2 - g.y - g.height / 2) < 0.6;
      }));
      assert.equal(aligned, true);
      await p.click("#toggleTourPins");
      assert.ok(await p.locator("#tourPins").isHidden());
      await p.click("#toggleTourPins");
      assert.equal(await p.locator("#toggleTourPins").getAttribute("aria-pressed"), "true");
      await p.click("#tourPhotos");
      await p.waitForFunction(() => !document.querySelector("#galleryLightbox").hidden && document.querySelector("#lightboxImg").naturalWidth === 1e3);
      await p.click("#lightboxNext");
      await p.click("#lightboxClose");
      assert.equal(await p.locator("body").getAttribute("data-mode"), "interior");
      await p.click("#tourDetails");
      assert.match(await p.locator(".productPrice").innerText(), /₽/);
      await p.locator(".productImageButton").click();
      await p.waitForFunction(() => !document.querySelector("#productZoom").hidden && document.querySelector("#productZoomImg").naturalWidth === 700);
      await p.keyboard.press("Escape");
      assert.ok(await p.locator("#productZoom").isHidden());
      assert.ok(await p.locator("#detailPanel").isVisible());
      await p.click("#closeDetails");
      if (i === 0) {
        await p.click("#tourFullscreen");
        await p.waitForFunction(() => !!document.fullscreenElement);
        await p.click("#tourFullscreen");
        await p.waitForFunction(() => !document.fullscreenElement);
      }
      await p.screenshot({ path: "grilling-viewer-" + i + ".png" });
      await p.click("#backMap");
      await p.waitForFunction(() => document.querySelector("#projectGallery").classList.contains("galleryVisible"));
      await p.click("#galleryBack");
      await p.waitForFunction(() => document.querySelector("#projectGallery").hidden);
      await p.waitForFunction(() => document.body.dataset.mode === "map");
      console.log("TOUR " + i + " ICONS, HIDE, PHOTO, DETAIL & RETURN PASS");
    }
    ;
    assert.equal(errors.length, 0, errors.join(";"));
    const m = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    await m.goto(url);
    await m.waitForFunction(() => document.querySelector("#loadingMap").hidden);
    await m.locator("#enter").tap();
    await m.waitForFunction(() => document.querySelector("#projectGallery").classList.contains("galleryVisible"));
    await m.locator("#galleryTourMobile").tap();
    await m.waitForFunction(() => document.body.dataset.tourKind === "panorama" && !document.querySelector("#transition").classList.contains("show"));
    await m.waitForTimeout(600);
    assert.equal(await m.evaluate(() => document.documentElement.scrollWidth), 390);
    const box = await m.locator("#resetView").boundingBox();
    assert.ok(box.width >= 120 && box.height >= 44);
    await m.screenshot({ path: "grilling-viewer-mobile.png" });
    await m.locator("#tourPhotos").tap();
    await m.locator("#lightboxClose").tap();
    await m.locator("#tourDetails").tap();
    await m.waitForFunction(() => document.querySelector("#detailPanel").hidden === false);
    await m.screenshot({ path: "grilling-detail-mobile.png" });
    console.log("MOBILE TOOLBAR, GALLERY & DETAILS PASS");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

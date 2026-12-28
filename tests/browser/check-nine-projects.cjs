const path = require("path"), assert = require("assert/strict"), { chromium } = require("playwright-core");
const url = process.env.MESTO_TEST_URL || "http://127.0.0.1:4177/";
(async () => {
  const b = await chromium.launch({ ...(process.env.MESTO_CHROME ? { executablePath: process.env.MESTO_CHROME } : { channel: "chrome" }), headless: true, args: ["--enable-unsafe-swiftshader"] });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(4e4);
    const errors = [], requests = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.status() + " " + r.url());
    });
    p.on("console", (e) => {
      if (e.type() === "error" && /shader|WebGL/i.test(e.text())) errors.push(e.text());
    });
    p.on("request", (r) => requests.push(new URL(r.url()).pathname));
    await p.goto(url);
    await p.waitForFunction(() => document.querySelector("#loadingMap").hidden && document.body.dataset.mapIntro === "done");
    assert.equal(await p.locator("#pins .pin").count(), 9);
    assert.equal(await p.locator("#rail button").count(), 9);
    assert.equal(requests.filter((x) => /^\/tours\/pano-[a-z-]+\.jpg$/.test(x)).length, 0);
    await p.screenshot({ path: "nine-map.png" });
    console.log("NINE MAP MARKERS, NO PANORAMA INITIAL LOAD PASS");
    for (let i = 0; i < 9; i++) {
      await p.locator("#rail button").nth(i).click();
      await p.waitForFunction(() => document.querySelector("#projectGallery").classList.contains("galleryVisible"));
      await p.waitForFunction(() => document.querySelectorAll(".galleryPhoto img").length === 3 && [...document.querySelectorAll(".galleryPhoto img")].every((x) => x.complete && x.naturalWidth === 1e3));
      assert.ok((await p.locator("#galleryNo").innerText()).includes("/ 09"));
      assert.equal(await p.locator(".caseStats dd").count(), 3);
      assert.ok(await p.locator(".caseColumns").isVisible());
      if (i === 0) {
        await p.screenshot({ path: "nine-case-top.png" });
        await p.mouse.move(750, 650);
        await p.mouse.wheel(0, 900);
        await p.waitForFunction(() => document.querySelector("#projectGallery").scrollTop > 100);
        assert.ok(await p.locator("#projectGallery").isVisible());
        await p.locator(".caseOutro").scrollIntoViewIfNeeded();
        await p.screenshot({ path: "nine-case-bottom.png" });
        await p.locator(".galleryHeading").scrollIntoViewIfNeeded();
        await p.mouse.click(10, 400);
        await p.waitForFunction(() => document.querySelector("#projectGallery").hidden);
        console.log("SCROLL CASE & BACKDROP DISMISS PASS");
        await p.click("#enter");
        await p.waitForFunction(() => document.querySelector("#projectGallery").classList.contains("galleryVisible"));
      }
      assert.equal(await p.locator(".caseProduct img").count() >= 2, true);
      await p.locator(".galleryPhoto").nth(1).click();
      await p.waitForFunction(() => !document.querySelector("#galleryLightbox").hidden && document.querySelector("#lightboxImg").naturalWidth === 1e3);
      await p.click("#lightboxClose");
      await p.click("#galleryTour");
      await p.waitForFunction(() => document.body.dataset.tourKind === "panorama" && !document.querySelector("#transition").classList.contains("show"));
      assert.equal(await p.locator(".tourPin").count() >= 2, true);
      await p.waitForTimeout(500);
      await p.click("#tourDetails");
      assert.ok(await p.locator("#detailPanel").isVisible());
      await p.waitForFunction(() => document.querySelector("#detailBody img").complete && document.querySelector("#detailBody img").naturalWidth === 700);
      await p.click("#closeDetails");
      await p.click("#backMap");
      await p.waitForFunction(() => document.querySelector("#projectGallery").classList.contains("galleryVisible"));
      await p.click("#galleryBack");
      await p.waitForFunction(() => document.querySelector("#projectGallery").hidden);
      await p.waitForFunction(() => document.body.dataset.mode === "map");
      console.log("CASE " + (i + 1) + " GALLERY, TOUR & DETAIL PASS");
    }
    assert.equal(errors.length, 0, errors.join(";"));
    const m = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    await m.goto(url);
    await m.waitForFunction(() => document.querySelector("#loadingMap").hidden && document.body.dataset.mapIntro === "done");
    assert.equal(await m.locator("#rail button").count(), 9);
    assert.equal(await m.evaluate(() => document.documentElement.scrollWidth), 390);
    await m.screenshot({ path: "nine-mobile-map.png" });
    await m.locator("#rail button").nth(8).tap();
    await m.waitForFunction(() => document.querySelector("#projectGallery").classList.contains("galleryVisible"));
    await m.locator("article#caseContent").scrollIntoViewIfNeeded();
    assert.ok(await m.locator("#projectGallery").isVisible());
    await m.screenshot({ path: "nine-mobile-case.png" });
    await m.locator("#galleryBack").tap();
    await m.waitForFunction(() => document.querySelector("#projectGallery").hidden);
    console.log("MOBILE 9 PROJECTS, SCROLL & BACK PASS");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

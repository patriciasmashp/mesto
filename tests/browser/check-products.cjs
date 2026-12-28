const fs = require("fs"), path = require("path"), assert = require("assert/strict"), { chromium } = require("playwright-core");
const url = process.env.MESTO_TEST_URL || "http://127.0.0.1:4177/";
(async () => {
  const browser = await chromium.launch({ ...(process.env.MESTO_CHROME ? { executablePath: process.env.MESTO_CHROME } : { channel: "chrome" }), headless: true, args: ["--enable-unsafe-swiftshader"] });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(4e4);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.status() + " " + r.url());
    });
    await p.goto(url);
    await p.waitForFunction(() => document.querySelector("#projectDesc").textContent.includes("Фотосфера"));
    for (const i of [0, 1, 2]) {
      await p.locator("#rail button").nth(i).click();
      await p.waitForFunction(() => document.querySelector("#projectGallery").classList.contains("galleryVisible"));
      await p.click("#galleryTour");
      await p.waitForFunction(() => document.body.dataset.tourKind === "panorama" && !document.querySelector("#transition").classList.contains("show"));
      await p.waitForTimeout(650);
      assert.equal(await p.locator(".tourPin").count(), 3);
      const label = await p.locator(".tourPin:visible").first().getAttribute("aria-label");
      await p.locator(".tourPin:visible").first().click();
      assert.ok(await p.locator("#detailBody h3").first().innerText() === label);
      for (let n = 0; n < 3; n++) {
        await p.locator("#detailTabs button").nth(n).click();
        assert.match(await p.locator(".productPrice").innerText(), /₽/);
        assert.match(await p.locator(".productLink").getAttribute("href"), /^https:\/\//);
        assert.match(await p.locator(".productNote").innerText(), /точная модель/);
        await p.waitForFunction(() => document.querySelector("#detailBody img").complete && document.querySelector("#detailBody img").naturalWidth === 700);
      }
      await p.waitForTimeout(320);
      await p.screenshot({ path: "mesto-product-" + i + ".png" });
      await p.click("#closeDetails");
      const reset = await p.locator("#resetView").boundingBox();
      assert.ok(reset.width >= 135 && reset.height >= 44);
      await p.click("#resetView");
      await p.click("#backMap");
      await p.waitForFunction(() => document.querySelector("#projectGallery").classList.contains("galleryVisible"));
      await p.click("#galleryBack");
      await p.waitForFunction(() => document.querySelector("#projectGallery").hidden);
      await p.waitForFunction(() => document.body.dataset.mode === "map");
      console.log("PROJECT " + i + " THREE CARDS & REAL PINS PASS");
    }
    assert.equal(errors.length, 0, errors.join(";"));
    const m = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await m.goto(url);
    await m.waitForFunction(() => document.querySelector("#projectDesc").textContent.includes("Фотосфера"));
    await m.locator("#enter").tap();
    await m.waitForFunction(() => document.querySelector("#projectGallery").classList.contains("galleryVisible"));
    await m.locator("#galleryTourMobile").tap();
    await m.waitForFunction(() => document.body.dataset.tourKind === "panorama" && !document.querySelector("#transition").classList.contains("show"));
    await m.waitForTimeout(600);
    const box = await m.locator("#resetView").boundingBox();
    assert.ok(box.width >= 120 && box.height >= 44);
    await m.locator("#tourDetails").tap();
    await m.waitForFunction(() => document.querySelector("#detailBody img").complete && document.querySelector("#detailBody img").naturalWidth === 700);
    await m.waitForTimeout(300);
    await m.screenshot({ path: "mesto-product-mobile.png" });
    assert.equal(await m.evaluate(() => document.documentElement.scrollWidth), 390);
    console.log("MOBILE CARD & LARGE RESET PASS");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const url = process.env.MESTO_TEST_URL || "http://127.0.0.1:4177/";
(async () => {
  const browser = await chromium.launch({ ...(process.env.MESTO_CHROME ? { executablePath: process.env.MESTO_CHROME } : { channel: "chrome" }), headless: true, args: ["--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(4e4);
    const errors = [], requests = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => requests.push(new URL(r.url()).pathname));
    await page.goto(url);
    await page.waitForFunction(() => document.body.dataset.mapIntro === "done");
    await page.waitForFunction(() => document.body.dataset.mapOrbit === "running");
    const pose = await page.locator("body").getAttribute("data-map-position");
    await page.waitForFunction((p) => document.body.dataset.mapPosition !== p, pose);
    await page.mouse.move(800, 450);
    await page.mouse.wheel(0, -700);
    await page.waitForFunction(() => Number(document.body.dataset.mapZoom) > 0.08);
    assert.equal(await page.locator("body").getAttribute("data-map-orbit"), "stopped");
    await page.mouse.down();
    await page.mouse.move(840, 480, { steps: 4 });
    await page.mouse.up();
    await page.waitForFunction(() => Number(document.body.dataset.mapZoom) < 5e-3);
    assert.equal(await page.locator("body").getAttribute("data-facades"), "none");
    console.log("IDLE ORBIT, WHEEL ZOOM, DRAG RETURN PASS");
    const pin = page.locator("#pins .pin:visible").first(), box = await pin.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 20, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    assert.equal(await page.locator("#projectGallery").isHidden(), true);
    await page.locator("#rail button").nth(3).click();
    await page.waitForFunction(() => document.querySelector("#projectGallery").classList.contains("galleryVisible"));
    let release;
    const gate = new Promise((resolve) => release = resolve);
    await page.route("**/pano-bath.jpg?*", async (route) => {
      await gate;
      await route.continue();
    });
    await page.locator("#galleryTour").click();
    await page.waitForFunction(() => document.querySelector("#transition").classList.contains("show"));
    await page.evaluate(() => document.querySelector("#galleryBack").click());
    await page.waitForFunction(() => document.body.dataset.mode === "map" && document.querySelector("#projectGallery").hidden);
    release();
    await page.waitForTimeout(1e3);
    assert.equal(await page.locator("body").getAttribute("data-mode"), "map");
    assert.equal(await page.locator("#transition").evaluate((el) => el.classList.contains("show")), false);
    assert.equal(requests.filter((path) => path.endsWith(".glb")).length, 0);
    assert.equal(requests.filter((path) => /\/tours\/(?:references|tours)\.json$/.test(path)).length, 0);
    assert.equal(errors.length, 0, errors.join(";"));
    console.log("CANCELLED PANORAMA, NO LEGACY REQUESTS PASS");
    await page.close();
    const reduced = await browser.newPage({ viewport: { width: 1e3, height: 700 }, reducedMotion: "reduce" });
    await reduced.goto(url);
    await reduced.waitForFunction(() => document.querySelector("#loadingMap").hidden);
    assert.equal(await reduced.locator("body").getAttribute("data-map-intro"), "done");
    assert.equal(await reduced.locator("body").getAttribute("data-traffic-visible"), "false");
    await reduced.locator("#rail button").nth(2).click();
    await reduced.waitForFunction(() => document.querySelector("#projectGallery").classList.contains("galleryVisible"));
    console.log("REDUCED MOTION DISABLES INTRO & TRAFFIC PASS");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

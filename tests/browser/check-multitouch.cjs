const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const url = process.env.MESTO_TEST_URL || "http://127.0.0.1:4177/";
(async () => {
  const browser = await chromium.launch({ ...(process.env.MESTO_CHROME ? { executablePath: process.env.MESTO_CHROME } : { channel: "chrome" }), headless: true, args: ["--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, reducedMotion: "reduce" });
    page.setDefaultTimeout(30000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(url);
    await page.waitForFunction(() => document.querySelector("#loadingMap").hidden && document.body.dataset.mapPosition);
    const session = await page.context().newCDPSession(page);
    const point = (id, x, y) => ({ id, x, y, radiusX: 3, radiusY: 3, force: 1 });
    const touch = (type, points) => session.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    const zoom = () => page.evaluate(() => Number(document.body.dataset.mapZoom));
    const a = 125, b = 265, y = 530;
    const target = await page.evaluate(([a,b,y]) => [a,b].map(x => document.elementFromPoint(x,y)?.closest("#scene,#pins .pin")?.id || document.elementFromPoint(x,y)?.closest("#pins .pin")?.className),[a,b,y]);
    assert.ok(target.every(Boolean), "Test touches must begin on map: "+JSON.stringify(target));
    await touch("touchStart", [point(1,a,y),point(2,b,y)]);
    for (let i=1;i<=5;i++) {
      await touch("touchMove",[point(1,a-i*9,y),point(2,b+i*9,y)]);
      await page.waitForTimeout(20);
    }
    await page.waitForFunction(() => +document.body.dataset.mapZoom > 0.18);
    const spread = await zoom();
    assert.ok(await page.locator("#projectGallery").isHidden());
    for (let i=4;i>=0;i--) {
      await touch("touchMove",[point(1,a-i*9,y),point(2,b+i*9,y)]);
      await page.waitForTimeout(20);
    }
    await touch("touchEnd", []);
    await page.waitForFunction((before) => +document.body.dataset.mapZoom < before - 0.12,spread);
    console.log("SPREAD + PINCH:", spread, "->", await zoom());
    await page.waitForFunction(() => +document.body.dataset.mapZoom < 0.01);

    async function contactAbovePins() {
      const result = await page.evaluate(() => {
        const c = document.querySelector("#contactMain"), cr = c.getBoundingClientRect();
        const intersects = r => r.left < cr.right && r.right > cr.left && r.top < cr.bottom && r.bottom > cr.top;
        const overlaps = [...document.querySelectorAll("#pins .pin:not([hidden])")].filter(pin =>
          intersects(pin.getBoundingClientRect())
        ).map(pin => {
          const r = pin.getBoundingClientRect();
          const x = (Math.max(cr.left,r.left) + Math.min(cr.right,r.right)) / 2;
          const y = (Math.max(cr.top,r.top) + Math.min(cr.bottom,r.bottom)) / 2;
          const hit = document.elementFromPoint(x,y);
          return { project: pin.dataset.project, buttonAbove: c === hit || c.contains(hit) };
        });
        const hit = document.elementFromPoint(cr.x+cr.width/2,cr.y+cr.height/2);
        return { overlaps, hit: c === hit || c.contains(hit), visible: getComputedStyle(c).visibility === "visible" };
      });
      assert.equal(result.visible,true);
      assert.equal(result.hit,true);
      assert.ok(result.overlaps.every(overlap => overlap.buttonAbove), JSON.stringify(result.overlaps));
      return result;
    }
    const defaultContact = await contactAbovePins();
    assert.ok(defaultContact.overlaps.length > 0, "Default mobile pose retains overlapping pins below the contact button");
    console.log("VISIBLE OVERLAPPING PINS:", defaultContact.overlaps);
    const before = await page.locator("body").getAttribute("data-map-target");
    await touch("touchStart",[point(3,195,530)]);
    for(let i=1;i<=6;i++) {
      await touch("touchMove",[point(3,195-i*12,530-i*13)]);
      await page.waitForTimeout(20);
    }
    await touch("touchEnd",[]);
    await page.waitForFunction(t=>document.body.dataset.mapTarget!==t,before);
    await contactAbovePins();
    assert.ok(await page.locator("#projectGallery").isHidden());
    await page.locator("#resetMap").tap();
    await page.waitForFunction(() => +document.body.dataset.mapZoom < .01);
    await contactAbovePins();
    await page.locator("#contactMain").tap();
    await page.waitForFunction(() => document.querySelector("#contactDialog").open);
    await page.locator("#contactClose").tap();
    await page.waitForFunction(() => !document.querySelector("#contactDialog").open);
    const pinIndex = await page.evaluate(() => [...document.querySelectorAll("#pins .pin")].findIndex(pin => {
      if (pin.hidden) return false;
      const r = pin.getBoundingClientRect(), x = r.x+r.width/2, y = r.y+r.height/2;
      const second = x < 195 ? x + 100 : x - 100;
      return pin.contains(document.elementFromPoint(x,y)) && document.elementFromPoint(second,y) === document.querySelector("#scene");
    }));
    assert.ok(pinIndex >= 0, "A marker outside the CTA remains interactive");
    const pin = page.locator("#pins .pin").nth(pinIndex);
    // Start the two-finger gesture on a project pin; it must not open a case.
    const box = await pin.boundingBox();
    const mx = box.x + box.width/2, my = box.y + box.height/2;
    const second = mx < 195 ? mx + 100 : mx - 100;
    const direction = mx < 195 ? 1 : -1;
    assert.ok(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)===document.querySelector("#scene"), [second,my]));
    await touch("touchStart", [point(4,mx,my),point(5,second,my)]);
    for (let i=1;i<=5;i++) {
      await touch("touchMove",[point(4,mx,my),point(5,second+direction*i*8,my)]);
      await page.waitForTimeout(20);
    }
    await touch("touchEnd", []);
    await page.waitForFunction(()=>+document.body.dataset.mapZoom>.1);
    assert.ok(await page.locator("#projectGallery").isHidden());
    await page.locator("#resetMap").tap();
    await page.waitForFunction(() => +document.body.dataset.mapZoom < .01);
    await pin.tap();
    await page.waitForFunction(() => document.querySelector("#projectGallery").classList.contains("galleryVisible"));
    assert.equal(await page.locator("#galleryCredit").count(),0);
    assert.match(await page.locator(".caseNote").innerText(),/условные/);
    await page.locator(".caseTour").scrollIntoViewIfNeeded();
    await page.locator(".caseTour").tap();
    await page.waitForFunction(()=>document.body.dataset.tourFov && document.body.dataset.tourKind==="panorama" && !document.querySelector("#transition").classList.contains("show"));
    const startFov = await page.evaluate(()=>+document.body.dataset.tourFov);
    const ty = await page.evaluate(()=>[360,420,480,540].find(y=>[125,265,80,310].every(x=>document.elementFromPoint(x,y)===document.querySelector("#scene"))));
    assert.ok(ty, "Two clear canvas touch targets in tour");
    await touch("touchStart",[point(6,125,ty),point(7,265,ty)]);
    for(let i=1;i<=5;i++){ await touch("touchMove",[point(6,125-i*9,ty),point(7,265+i*9,ty)]); await page.waitForTimeout(20); }
    await page.waitForFunction(f=>+document.body.dataset.tourFov < f-10,startFov);
    const closeFov=await page.evaluate(()=>+document.body.dataset.tourFov);
    for(let i=4;i>=0;i--){ await touch("touchMove",[point(6,125-i*9,ty),point(7,265+i*9,ty)]); await page.waitForTimeout(20); }
    await touch("touchEnd",[]);
    await page.waitForFunction(f=>+document.body.dataset.tourFov > f+10,closeFov);
    console.log("TOUR SPREAD + PINCH:",startFov,"->",closeFov,"->",await page.evaluate(()=>+document.body.dataset.tourFov));
    await page.locator("#backMap").tap();
    await page.waitForFunction(()=>document.querySelector("#projectGallery").classList.contains("galleryVisible"));
    await page.locator("#galleryBack").tap();
    await page.waitForFunction(() => document.querySelector("#projectGallery").hidden);
    assert.equal(await page.locator("#attribution").getAttribute("href"),"https://www.openstreetmap.org/copyright");
    assert.equal(errors.length,0,errors.join(";"));
    console.log("ONE-FINGER PAN, CONTACT HIT AREA, PIN TAP, CASE AND OSM CREDIT PASS");
    await page.waitForTimeout(500);
    await page.screenshot({path:"mobile-map-touch.png"});
    await page.goto(url+"about.html");
    assert.equal(await page.locator("a[href*='polyhaven.com']").count(),0);
    assert.match(await page.locator("footer").innerText(),/не выполненные работы/);
    console.log("OPTIONAL LICENSE CREDITS MOVED OUT OF UI; DEMO DISCLOSURE REMAINS");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

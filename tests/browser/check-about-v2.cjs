const path = require("path"), assert = require("assert/strict"), { chromium } = require("playwright-core");
const url = process.env.MESTO_TEST_URL || "http://127.0.0.1:4177/";
(async () => {
  const browser = await chromium.launch({ ...(process.env.MESTO_CHROME ? { executablePath: process.env.MESTO_CHROME } : { channel: "chrome" }), headless: true, args: ["--enable-unsafe-swiftshader"] });
  try {
    for (const vw of [1440, 390]) {
      const p = await browser.newPage({ viewport: { width: vw, height: vw === 1440 ? 900 : 844 }, isMobile: vw === 390, hasTouch: vw === 390, deviceScaleFactor: 1 });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.status() + " " + r.url());
      });
      await p.goto(url + "about.html");
      await p.locator(".hero-image img").waitFor();
      await p.waitForFunction(() => document.querySelector(".hero-image img").complete && document.querySelector(".hero-image img").naturalWidth > 0);
      await p.waitForTimeout(900);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), vw);
      await p.screenshot({ path: "about-v2-" + vw + ".png", fullPage: true });
      await p.locator("#services").scrollIntoViewIfNeeded();
      assert.equal(await p.locator(".service-list li").count(), 4);
      await p.locator(".projects").scrollIntoViewIfNeeded();
      await p.waitForFunction(() => [...document.querySelectorAll(".strip img")].every((x) => x.complete && x.naturalWidth));
      await p.screenshot({ path: "about-v2-" + vw + ".png", fullPage: true });
      assert.equal(errors.length, 0, errors.join(";"));
      await p.locator(".projects .primary").click();
      await p.waitForURL(url);
      await p.waitForFunction(() => document.querySelector("#loadingMap").hidden);
      await p.locator("#aboutLink").click();
      await p.waitForURL("**/about.html");
      console.log(vw + " px layout, images, navigation PASS");
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

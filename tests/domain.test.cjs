const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const root = path.join(__dirname, "..");
async function load(file) {
  const options = { entryPoints: [path.join(root, file)], bundle: true, format: "esm", platform: "node", write: false };
  if (process.env.MESTO_NODE_MODULES) options.nodePaths = [process.env.MESTO_NODE_MODULES];
  const source = esbuild.buildSync(options).outputFiles[0].text;
  return import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
}
test("catalog has 9 aligned, licensed demonstration projects and 24 useful details", async () => {
  const { projects, projectNumber, totalProjects, detailPrice } = await load("src/catalog.js");
  const city = require("../data/map/city.json"), extra = require("../data/projects/extra-markers.json");
  assert.equal(projects.length, 9);
  assert.equal(totalProjects, "09");
  assert.deepEqual(projects.map((p) => p.id), ["villa", "japandi", "light-classic", "bath", "kitchen", "classic", "minimal", "attic", "lounge"]);
  assert.equal(new Set(projects.map((p) => p.id)).size, 9);
  assert.equal(projects.flatMap((p) => p.details).length, 24);
  projects.forEach((p, i) => {
    assert.deepEqual(p.marker, city.markers[i]);
    if (i >= 3) assert.equal(p.marker.index, extra[i - 3].index);
    assert.equal(projectNumber(i), String(i + 1).padStart(2, "0"));
    assert.ok(p.address && p.name && p.description && p.study.cost && p.study.scope && p.study.term && p.study.challenge);
    assert.equal(p.photos.length, 3);
    assert.ok(p.photos.every((x) => x.license === "CC0" && x.source.startsWith("https://polyhaven.com/a/")));
    assert.ok(Number.isFinite(p.panorama.yaw) && Number.isFinite(p.panorama.pitch));
    for (const url of [p.image, p.panorama.url, ...p.photos.map((photo) => photo.src), ...p.details.map((detail) => "tours/" + detail.file)]) {
      assert.ok(fs.existsSync(path.join(root, url.split("?")[0])), url);
    }
    for (const detail of p.details) {
      assert.ok(detail.position.length === 3 && detail.position.every(Number.isFinite));
      assert.ok(detail.kind && detail.object && detail.name && detail.spec);
      if (detail.url) {
        assert.match(detail.url, /^https:\/\//);
        assert.ok(detail.price > 0 && detail.store);
        assert.match(detailPrice(detail), /₽/);
      }
    }
  });
});
test("local contact draft validates phone or Telegram and trims fields", async () => {
  const { validateContact } = await load("src/ui/contact.js");
  const valid = validateContact({ name: "  Егор ", way: " +7 (999) 123-45-67 ", task: "  Ремонт комнаты " });
  assert.deepEqual(valid.errors, { name: "", way: "", task: "" });
  assert.equal(valid.name, "Егор");
  assert.equal(valid.way, "+7 (999) 123-45-67");
  const telegram = validateContact({ name: "Егор", way: "@valid_name", task: "Ремонт" });
  assert.equal(telegram.errors.way, "");
  for (const way of ["test", "@a", "+7abc", "123", "9999999999999999", "a@example.org"]) {
    const invalid = validateContact({ name: "x", way, task: "a" });
    assert.ok(invalid.errors.name && invalid.errors.way && invalid.errors.task, way);
  }
});

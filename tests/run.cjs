const path = require("node:path"), fs = require("node:fs"), os = require("node:os");
const { spawn, spawnSync } = require("node:child_process");
const root = path.join(__dirname, "..");
const output = fs.mkdtempSync(path.join(os.tmpdir(), "mesto-tests-"));
const tests = [
  "check-nine-projects.cjs",
  "check-contact-direct.cjs",
  "check-map-motion.cjs",
  "check-grilling-ui.cjs",
  "check-about-v2.cjs",
  "check-products.cjs",
  "check-interaction-regressions.cjs",
  "check-tour-refined.cjs",
  "check-header-fixed.cjs",
  "check-multitouch.cjs"
];
const run = (args, env = process.env) => {
  const result = spawnSync(process.execPath, args, { cwd: output, stdio: "inherit", env });
  if (result.status !== 0) throw new Error("Failed: " + args.join(" "));
};
async function main() {
  run(["--test", path.join(__dirname, "domain.test.cjs")]);
  const server = spawn(process.execPath, [path.join(root, "server.cjs"), "0"], { cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "inherit"] });
  try {
    const url = await new Promise((resolve, reject) => {
      let stdout = "";
      const timer = setTimeout(() => reject(new Error("Local test server did not start")), 1e4);
      server.stdout.on("data", (data) => {
        stdout += data.toString();
        const match = stdout.match(/http:\/\/127\.0\.0\.1:(\d+)/);
        if (match) {
          clearTimeout(timer);
          resolve(match[0] + "/");
        }
      });
      server.once("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      server.once("exit", (code) => {
        clearTimeout(timer);
        reject(new Error("Local test server exited: " + code));
      });
    });
    const env = { ...process.env, MESTO_TEST_URL: url };
    for (const name of tests) {
      console.log("\n=== " + name + " ===");
      run([path.join(__dirname, "browser", name)], env);
    }
    console.log("\nAll tests passed. Browser screenshots:", output);
  } finally {
    server.kill();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

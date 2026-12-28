const path = require("node:path");
const fs = require("node:fs");
const { buildSync } = require("esbuild");
const options = {
  entryPoints: [path.join(__dirname, "portfolio.js")],
  bundle: true,
  minify: true,
  write: true,
  outfile: path.join(__dirname, "bundle.js"),
  target: ["chrome100", "safari15.4"],
  format: "iife",
  legalComments: "none"
};
if (process.env.MESTO_NODE_MODULES) options.nodePaths = [process.env.MESTO_NODE_MODULES];
buildSync(options);
const firstScreen = ["index.html", "styles/portfolio.css", "bundle.js"].reduce((sum, file) => sum + fs.statSync(path.join(__dirname, file)).size, 0);
console.log("First screen HTML+CSS+JS", firstScreen, "bytes");

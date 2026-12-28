const http = require("http"), fs = require("fs"), path = require("path"), zlib = require("zlib"), root = __dirname, port = Number(process.argv[2] || 4177);
const mime = { ".ttf": "font/ttf", ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".glb": "model/gltf-binary", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const allowed = /^(index\.html|about\.html|data-sources\.html|bundle\.js|styles\/(?:portfolio|about|case-concept)\.css|styles\/Manrope-variable\.ttf|tours\/(villa|villa-door|villa-real|japandi|light-classic|villa-reference-[12346]|villa-real-reference-[12345]|japandi-reference-[12345]|light-classic-reference-[12345]|japandi-photo-[23]|light-classic-photo-[23])\.(glb|png|jpg|webp)|tours\/pano-(?:villa|japandi|light-classic|bath|kitchen|classic|minimal|attic|lounge)(?:-view-[1-4])?\.jpg|tours\/detail-(?:villa|japandi|light-classic|bath|kitchen|classic|minimal|attic|lounge)-[1-4]\.jpg|tours\/(?:tours|references|panoramas)\.json)$/;
const server = http.createServer((req, res) => {
  let url;
  try {
    url = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname).replace(/^\//, "") || "index.html";
  } catch {
    res.writeHead(400);
    return res.end("Bad URL");
  }
  if (!allowed.test(url)) {
    res.writeHead(404);
    return res.end("Not found");
  }
  const f = path.join(root, url);
  fs.stat(f, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404);
      return res.end("Not found");
    }
    const ext = path.extname(f), headers = { "Content-Type": mime[ext] || "application/octet-stream", "Cache-Control": ext === ".html" || ext === ".js" || ext === ".json" ? "no-cache" : "private, max-age=3600", "X-Content-Type-Options": "nosniff" };
    if (/gzip/.test(req.headers["accept-encoding"] || "") && [".html", ".js", ".json", ".css"].includes(ext)) {
      res.writeHead(200, { ...headers, "Content-Encoding": "gzip", "Vary": "Accept-Encoding" });
      fs.createReadStream(f).pipe(zlib.createGzip()).pipe(res);
    } else {
      res.writeHead(200, { ...headers, "Content-Length": st.size });
      fs.createReadStream(f).pipe(res);
    }
  });
});
server.listen(port, "127.0.0.1", () => console.log("Место: http://127.0.0.1:" + server.address().port));

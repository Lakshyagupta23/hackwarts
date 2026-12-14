// Package from the repository root into a new, empty directory.
// Group dynamic image paths under one digest so canvas and CSS share URLs.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

const out = path.resolve(process.argv[2]);
if (fs.existsSync(out) && fs.readdirSync(out).length) throw Error("Expected an empty build directory");
function write(file, data) {
  const target = path.join(out, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, data);
}
const digest = (data) => createHash("sha256").update(data).digest("hex").slice(0, 16);
const files = (dir) => fs.readdirSync(dir).sort().map((name) => dir + "/" + name);
const versions = new Map();
for (const folder of ["assets/img", "assets/fonts"]) {
  const entries = files(folder);
  const id = digest(entries.map((file) => file + digest(fs.readFileSync(file))).join("\n"));
  const prefix = "static/" + id + "/";
  versions.set(folder + "/", prefix + folder + "/");
  for (const file of entries) write(prefix + file, fs.readFileSync(file));
}
function versionAssets(text) {
  for (const [folder, hashed] of versions) text = text.replaceAll(folder, hashed);
  return text;
}
// The two movies, posters and audio keep their public paths and range support.
for (const dir of ["assets/nightfall", "assets/audio"])
  fs.cpSync(dir, path.join(out, dir), { recursive: true });
// Social crawlers use stable public paths. Discover them from the page metadata.
const pages = [];
const code = new Map();
for (const file of [...files("css"), ...files("js")]) {
  let text = versionAssets(fs.readFileSync(file, "utf8"));
  if (file.endsWith(".css")) text = text.replaceAll("../static/", "../../../static/")
    .replaceAll("../assets/nightfall/", "../../../assets/nightfall/");
  const dest = file === "js/config.js" ? file : "static/" + digest(text) + "/" + file;
  write(dest, text);
  code.set(file, file === "js/config.js" ? dest + "?v=" + digest(text) : dest);
}
for (const file of fs.readdirSync(".").filter((name) => name.endsWith(".html"))) {
  const html = fs.readFileSync(file, "utf8")
    .replace(/((?:src|srcset|href|data-img)=")(assets\/img\/)/g, (_, attr, folder) => attr + versions.get(folder))
    .replace(/((?:src|href|data-qr|data-pass)=")((?:js|css)\/[\w.-]+)(?:\?v=[\w.-]+)?"/g, (_, attr, name) => {
      if (!code.has(name)) throw Error("Unknown resource " + name);
      return attr + code.get(name) + '"';
    });
  const preview = html.match(/property="og:image" content="https:\/\/hackwarts-cyan\.vercel\.app\/(assets\/img\/[\w.-]+)"/)?.[1];
  if (!preview) throw Error("Missing share image for " + file);
  write(preview, fs.readFileSync(preview));
  if (file !== "404.html") {
    const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
    const expected = "https://hackwarts-cyan.vercel.app/" + (file === "index.html" ? "" : file);
    if (canonical !== expected || !html.includes('property="og:url" content="' + expected + '"'))
      throw Error("Incorrect canonical or share URL for " + file);
    pages.push(canonical);
  }
  write(file, html);
}
write("sitemap.xml", [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...pages.sort().map(url => "  <url><loc>" + url + "</loc></url>"),
  "</urlset>", "",
].join("\n"));
write("robots.txt", "User-agent: *\nAllow: /\nSitemap: https://hackwarts-cyan.vercel.app/sitemap.xml\n");
write("vercel.json", fs.readFileSync("vercel.json"));

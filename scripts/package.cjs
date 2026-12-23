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
// Only ship browser assets, even when the local checkout contains ignored
// configuration, private keys or backend files. Never follow symlinks.
const publicTypes = {
  "assets/img": /\.(avif|svg|webp|png|jpe?g)$/i,
  "assets/fonts": /(?:\.woff2|-LICENSE\.txt)$/i,
  "assets/nightfall": /\.(mp4|webp|jpe?g)$/i,
  "assets/audio": /\.mp3$/i,
  css: /\.css$/i,
  js: /\.js$/i,
  ".": /\.html$/i,
};
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .filter(entry => entry.isFile() && !entry.name.startsWith(".") && publicTypes[dir].test(entry.name))
  .map(entry => path.posix.join(dir, entry.name)).sort();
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
for (const dir of ["assets/nightfall", "assets/audio"]) {
  for (const file of files(dir)) write(file, fs.readFileSync(file));
}
// Social crawlers use stable public paths. Discover them from the page metadata.
const pages = [];
const code = new Map();
for (const file of [...files("css"), ...files("js")]) {
  if (file==="js/journal.js" || file==="js/submissions.js") continue;
  let text = versionAssets(fs.readFileSync(file, "utf8"));
  if(file==="js/config.js"&&process.argv.includes("--hosted")){
    if(!text.includes("HOSTED: false"))throw Error("Hosted configuration missing");
    text=text.replace("HOSTED: false","HOSTED: true");
  }
  if (file.endsWith(".css")) text = text.replaceAll("../static/", "../../../static/")
    .replaceAll("../assets/nightfall/", "../../../assets/nightfall/");
  const dest = file === "js/config.js" ? file : "static/" + digest(text) + "/" + file;
  write(dest, text);
  code.set(file, file === "js/config.js" ? dest + "?v=" + digest(text) : dest);
}
const images = new Set(files("assets/img"));
for (const file of files(".")) {
  const html = fs.readFileSync(file, "utf8")
    .replace(/((?:src|srcset|href|data-img)=")(assets\/img\/)/g, (_, attr, folder) => attr + versions.get(folder))
    .replace(/((?:src|href|data-qr|data-pass)=")((?:js|css)\/[\w.-]+)(?:\?v=[\w.-]+)?"/g, (_, attr, name) => {
      if (!code.has(name)) throw Error("Unknown resource " + name);
      return attr + code.get(name) + '"';
    });
  const preview = html.match(/property="og:image" content="https:\/\/hackwarts-cyan\.vercel\.app\/(assets\/img\/[\w.-]+)"/)?.[1];
  if (!images.has(preview)) throw Error("Missing or invalid share image for " + file);
  write(preview, fs.readFileSync(preview));
  if (file !== "404.html") {
    const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
    const expected = "https://hackwarts-cyan.vercel.app/" + (file === "index.html" ? "" : file);
    if (canonical !== expected || !html.includes('property="og:url" content="' + expected + '"'))
      throw Error("Incorrect canonical or share URL for " + file);
    if (file !== "admin.html") pages.push(canonical);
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

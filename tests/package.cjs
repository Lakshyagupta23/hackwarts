// Build a small fixture containing dummy private files alongside public ones.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

test("the static upload excludes local configuration and server files", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hackwarts-package-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const fixture = {
    "index.html": '<link rel="canonical" href="https://hackwarts-cyan.vercel.app/">' +
      '<meta property="og:url" content="https://hackwarts-cyan.vercel.app/">' +
      '<meta property="og:image" content="https://hackwarts-cyan.vercel.app/assets/img/home.webp">',
    "vercel.json": "{}",
    "assets/img/home.webp": "image",
    "assets/fonts/example.woff2": "font",
    "assets/audio/music.mp3": "music",
    "assets/nightfall/clip.mp4": "film",
    "css/style.css": "body {}",
    "js/config.js": "window.example = true;",
  };
  for (const name of [".env", ".vercel/project.json", "api/handler.ts", "js/.env.local",
    "css/dev.key", "assets/img/private.pem", "assets/fonts/.env", "assets/audio/.env",
    "assets/nightfall/backup.dump", "assets/audio/private/recording.mp3"]) {
    fixture[name] = "PRIVATE_FIXTURE";
  }
  for (const [file, content] of Object.entries(fixture)) {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
  const out = path.join(root, "dist");
  execFileSync(process.execPath, [require.resolve("../scripts/package.cjs"), out], { cwd: root });
  for (const name of ["index.html", "assets/img/home.webp", "assets/audio/music.mp3",
    "assets/nightfall/clip.mp4", "js/config.js"]) {
    assert.ok(fs.existsSync(path.join(out, name)), name);
  }
  for (const name of fs.readdirSync(out, { recursive: true })) {
    const file = path.join(out, name);
    if (fs.statSync(file).isFile()) assert.doesNotMatch(fs.readFileSync(file, "utf8"), /PRIVATE_FIXTURE/, name);
  }
});

// Build in a fresh directory. Only public/ can be served as static content.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const target = path.resolve(process.argv[2] || "dist/release");
if (fs.existsSync(target) && fs.readdirSync(target).length) throw Error("Select a fresh release directory");
const site = path.join(target, "public");
execFileSync(process.execPath, ["scripts/package.cjs", site, ...(process.argv.includes("--hosted")?["--hosted"]:[])], {stdio:"inherit"});
fs.renameSync(path.join(site, "vercel.json"), path.join(target, "vercel.json"));
for (const name of ["package.json", "package-lock.json", "tsconfig.json"]) {
  fs.copyFileSync(name, path.join(target, name));
}
for (const dir of ["api", "server"]) {
  fs.mkdirSync(path.join(target, dir));
  for (const file of fs.readdirSync(dir, {withFileTypes: true})) {
    if (file.isFile() && /^[a-z][a-z0-9-]*\.ts$/.test(file.name)) {
      fs.copyFileSync(path.join(dir, file.name), path.join(target, dir, file.name));
    }
  }
}
console.log("Staged static site and functions at", target);

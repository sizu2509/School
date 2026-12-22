import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const RES_DIR = path.join(ROOT, "android", "app", "src", "main", "res");
const ICON_ANY = path.join(ROOT, "assets", "icon.png");
const ICON_MASKABLE = path.join(ROOT, "assets", "icon-maskable.png");

const DENSITIES = [
  { name: "mipmap-mdpi", launcher: 48, foreground: 108 },
  { name: "mipmap-hdpi", launcher: 72, foreground: 162 },
  { name: "mipmap-xhdpi", launcher: 96, foreground: 216 },
  { name: "mipmap-xxhdpi", launcher: 144, foreground: 324 },
  { name: "mipmap-xxxhdpi", launcher: 192, foreground: 432 },
];

function detectImageTool() {
  for (const tool of ["magick", "convert"]) {
    try {
      execFileSync(tool, ["-version"], { stdio: "ignore" });
      return tool;
    } catch {
      // try next tool
    }
  }
  return null;
}

function writeResizedPng(tool, src, dest, size) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (!tool) {
    fs.copyFileSync(src, dest);
    return;
  }
  const args =
    tool === "magick"
      ? [src, "-resize", `${size}x${size}`, "-gravity", "center", "-extent", `${size}x${size}`, dest]
      : [src, "-resize", `${size}x${size}`, "-gravity", "center", "-extent", `${size}x${size}`, dest];
  execFileSync(tool, args, { stdio: "inherit" });
}

if (fs.existsSync(RES_DIR)) {
  const tool = detectImageTool();
  console.log(`Configuring Android icons (tool: ${tool || "copy-fallback"})...`);

  if (fs.existsSync(ICON_ANY) && fs.existsSync(ICON_MASKABLE)) {
    for (const d of DENSITIES) {
      const dir = path.join(RES_DIR, d.name);
      writeResizedPng(tool, ICON_ANY, path.join(dir, "ic_launcher.png"), d.launcher);
      writeResizedPng(tool, ICON_ANY, path.join(dir, "ic_launcher_round.png"), d.launcher);
      writeResizedPng(tool, ICON_MASKABLE, path.join(dir, "ic_launcher_foreground.png"), d.foreground);
    }
  }

  // Adaptive icon background color matching brand blue (#0b5ed7)
  const valuesDir = path.join(RES_DIR, "values");
  fs.mkdirSync(valuesDir, { recursive: true });
  const bgFile = path.join(valuesDir, "ic_launcher_background.xml");
  fs.writeFileSync(
    bgFile,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0b5ed7</color>\n</resources>\n`,
    "utf8"
  );

  // Update brand colors for status bar / splash consistency
  const colorsFile = path.join(valuesDir, "colors.xml");
  fs.writeFileSync(
    colorsFile,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="colorPrimary">#0b5ed7</color>\n    <color name="colorPrimaryDark">#084298</color>\n    <color name="colorAccent">#0ea5e9</color>\n</resources>\n`,
    "utf8"
  );

  console.log("Android icons & brand colors configured successfully.");
} else {
  console.warn("android/app/src/main/res not found — skipping icon setup.");
}

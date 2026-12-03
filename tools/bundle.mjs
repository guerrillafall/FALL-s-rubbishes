import assert from "node:assert/strict";
import {mkdirSync, readFileSync, writeFileSync} from "node:fs";
import {dirname, resolve} from "node:path";
import {fileURLToPath} from "node:url";
import vm from "node:vm";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "dist");
const outFile = resolve(outDir, "模拟人生？！.html");

const readText = name => readFileSync(resolve(root, name), "utf8").replace(/^\uFEFF/, "");
const readDataUrl = name => "data:image/png;base64," + readFileSync(resolve(root, name)).toString("base64");
const safeInline = code => code.replace(/<\/script>/gi, "<\\/script>");

const css = readText("style.css").replace(/<\/style>/gi, "<\\/style>");
const iconData = readDataUrl("icon.png");
const gptData = readDataUrl("gpt-girl.png");
const scriptsBeforeGame = ["world.js", "school.js", "memory-rules.js", "memory.js", "study-week.js", "engine.js"];
const gameScript = readText("game.js");

let html = readText("index.html");
// 移除外部样式、外部 manifest、旧外链脚本与 SW 注册
html = html.replace(/<link\s+rel="manifest"[^>]*>/i, "");
html = html.replace(/<link\s+rel="stylesheet"\s+href="style\.css"[^>]*>/i, `<style>${css}</style>`);
html = html.replace(/<img\s+class="brand-icon"\s+src="icon\.png"/i, `<img class="brand-icon" src=""`);
html = html.replace(/<link\s+rel="icon"[^>]*>/i, `<link rel="icon" type="image/png" href="">`);
html = html.replace(/<link\s+rel="apple-touch-icon"[^>]*>/i, `<link rel="apple-touch-icon" href="">`);
html = html.replace(/<meta\s+property="og:image"[^>]*>/i, "");

const assetBootstrap = `<script>
const __EMBED_ASSETS__ = ${JSON.stringify({"icon.png": iconData, "gpt-girl.png": gptData})};
document.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"]').forEach(el => { el.href = __EMBED_ASSETS__["icon.png"]; });
document.querySelectorAll('img.brand-icon').forEach(el => { el.src = __EMBED_ASSETS__["icon.png"]; });
</script>`;

const characterPatch = `<script>
if (typeof WORLD !== "undefined" && Array.isArray(WORLD.characters)) {
  WORLD.characters.forEach(c => { if (c.art && __EMBED_ASSETS__[c.art]) c.art = __EMBED_ASSETS__[c.art]; });
}
</script>`;

const inlineScripts = [
  assetBootstrap,
  ...scriptsBeforeGame.map(name => `<script>\n${safeInline(readText(name))}\n</script>`),
  characterPatch,
  `<script>\n${safeInline(gameScript)}\n</script>`
].join("\n");

html = html.replace(
  /<script\s+src="world\.js">[\s\S]*?<\/html>/i,
  inlineScripts + "\n</html>"
);

mkdirSync(outDir, {recursive: true});
writeFileSync(outFile, html, "utf8");

// 自检：确认无外部依赖残留、manifest.json 合法且全部内联脚本无语法错误
JSON.parse(readText("manifest.json"));
assert.ok(!/src="[^"]+\.js"/i.test(html), "单文件版不应残留外链 JS");
assert.ok(!/href="style\.css"/i.test(html), "单文件版不应残留外链 CSS");
assert.ok(html.includes("data:image/png;base64,"), "单文件版应内嵌 PNG 图片资源");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
assert.equal(scripts.length, inlineScripts.split("<script>").length - 1);
scripts.forEach((code, idx) => new vm.Script(code, {filename: `bundle_inline_${idx}.js`}));

const sizeKB = Math.round(Buffer.byteLength(html, "utf8") / 1024);
console.log(`已生成并通过自检：${outFile}（${sizeKB} KB，${scripts.length} 段内联脚本，零外部依赖）`);

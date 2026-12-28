// Run from the project root with an output path outside docs/.
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve} from "node:path";
import {Script} from "node:vm";

const dest = process.argv[2];
if (!dest || !dest.endsWith(".html") || resolve(dest).startsWith(resolve("docs")+"/")) {
  throw new Error("Usage: node scripts/pack.mjs ../TagEm-Photo.html");
}
const read = file => readFileSync("docs/"+file,"utf8");
const hash = body => "'sha256-"+createHash("sha256").update(body).digest("base64")+"'";
const inline = (file,type) => "data:"+type+";base64,"+readFileSync("docs/"+file).toString("base64");
const css = read("game.css")
  .replace("fonts/nunito.woff2",inline("fonts/nunito.woff2","font/woff2"))
  .replace("players.png",inline("players.png","image/png"))
  .replace("scenes.png",inline("scenes.png","image/png"));
const code = '"use strict";\n'+["game.mjs","app.mjs"]
  .map(file=>read(file).replace(/^import .*\n|^export /gm,"")).join("\n");
new Script(code); // Fail before writing if modules no longer combine cleanly.
const license = read("fonts/nunito-LICENSE").replaceAll("--","- -");
const page = read("index.html")
  .replace("script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self';",
    "script-src "+hash(code)+"; style-src "+hash(css)+"; img-src data:; font-src data:;")
  .replace('<link rel="stylesheet" href="game.css">',()=>"<style>"+css+"</style>")
  .replace('<script type="module" src="app.mjs"></script>',"")
  .replace("</body>",()=>"<script>"+code+"</script>\n</body>")
  .replace("</html>",()=>"<!-- Nunito license\n"+license+"\n-->\n</html>");
if (page.includes(" src=") || page.includes('href="game.css"') || !page.includes(hash(code))) {
  throw new Error("External dependency or invalid script policy in standalone file");
}
writeFileSync(dest,page);
console.log("Built", dest);

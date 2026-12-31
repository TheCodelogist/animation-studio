// Collects what the website shows from the app itself: the live scenes of samples/ with the modules they load, and the
// pictures of all samples. The output is generated (public/live, public/samples, samples.json), so nothing is kept twice.
import fs from "node:fs";
import path from "node:path";
import { moduleGraph } from "../src/lib/projects/sourceFiles.ts";

const site = import.meta.dirname,
  root = path.dirname(site),
  live = path.join(site, "public/live"),
  posters = path.join(site, "public/samples");
const folders = {
  three: "node_modules/three/build",
  jsm: "node_modules/three/examples/jsm",
  geo: "node_modules/world-atlas",
  kit: "kit",
  styles: "styles",
};
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

for (const dir of [live, posters]) fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(posters, { recursive: true });
const styles = JSON.parse(read("styles/styles.json"));
const shared = new Set(["kit/fonts.js"]);
const samples = fs
  .readdirSync(path.join(root, "samples"))
  .filter((id) => fs.existsSync(path.join(root, "samples", id, "project.json")))
  .map((id) => {
    const folder = `samples/${id}`,
      project = JSON.parse(read(`${folder}/project.json`)),
      html = read(`${folder}/scene/index.html`),
      source = (name) => {
        const [head, ...rest] = name.split("/");
        return name.startsWith("scene/") ? `${folder}/${name}` : [folders[head], ...rest].join("/");
      };
    const graph = moduleGraph(html, (name) => read(source(name)));
    for (const name of ["kit/lit.js", "kit/cinema.js", "scene/words.js"])
      if (fs.existsSync(path.join(root, source(name)))) graph.request(name);
    const names = [...graph.files],
      size = names.reduce((sum, name) => sum + fs.statSync(path.join(root, source(name))).size, 0);
    fs.copyFileSync(path.join(root, folder, "poster.jpg"), path.join(posters, `${id}.jpg`));
    for (const name of names)
      if (!name.startsWith("scene/")) shared.add(name);
      else copy(source(name), `${id}/${name}`);
    if (names.some((name) => name.startsWith("kit/people/"))) shared.add("kit/people/LICENSE.md");
    copy(`${folder}/scene/words.js`, `${id}/scene/words.js`);
    fs.writeFileSync(
      path.join(live, id, "scene/index.html"),
      html
        .replaceAll('"/files/', '"../../')
        .replace("</head>", '<script type="module">import "kit/fonts.js";</script></head>'),
    );
    const style = styles.find((s) => s.id === project.style);
    return { id, title: project.title, style: style.name, wide: project.format === "long", mb: Math.round(size / 1e6) };
  });
for (const name of shared) {
  const [head, ...rest] = name.split("/");
  copy([folders[head], ...rest].join("/"), name);
}
fs.writeFileSync(path.join(site, "samples.json"), JSON.stringify(samples, null, 2) + "\n");
console.log(`${samples.length} live samples`);

function copy(from, to) {
  const target = path.join(live, to);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(root, from), target);
}

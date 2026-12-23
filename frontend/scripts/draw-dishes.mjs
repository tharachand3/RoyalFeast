// Draws every dish picture and the banana leaf as SVG files:  npm run draw
// Each dish has a fixed random seed, so the pictures come out the same each time.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const PUBLIC = fileURLToPath(new URL("../public/", import.meta.url));
const TAU = Math.PI * 2;
const r1 = (value) => Math.round(value * 10) / 10;

const randomFrom = (text) => {
  let seed = [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) | 0, 7);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// ---- small building blocks ------------------------------------------------
const circle = (x, y, r, fill, more = "") => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${fill}" ${more}/>`;
const ellipse = (x, y, rx, ry, turn, fill, more = "") =>
  `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" transform="rotate(${r1(turn)} ${r1(x)} ${r1(y)})" fill="${fill}" ${more}/>`;
const path = (d, fill, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d, color, width, more = "") =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const at = (x, y, turn, content, size = 1) =>
  `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(turn)}) scale(${size})">${content}</g>`;

const kit = (name) => {
  const random = randomFrom(name);
  const between = (low, high) => low + random() * (high - low);
  const pick = (list) => list[Math.floor(random() * list.length)];

  // A soft, uneven round shape.
  const blobPath = (x, y, r, wobble = 0.16, points = 8) => {
    const dots = Array.from({ length: points }, (_, i) => {
      const angle = (i / points) * TAU;
      const reach = r * (1 - wobble + random() * wobble * 2);
      return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach];
    });
    const dot = (i) => dots[(i + points) % points];
    let d = `M${r1(dots[0][0])} ${r1(dots[0][1])}`;
    for (let i = 0; i < points; i += 1) {
      const [a, b, c, e] = [dot(i - 1), dot(i), dot(i + 1), dot(i + 2)];
      d += `C${r1(b[0] + (c[0] - a[0]) / 6)} ${r1(b[1] + (c[1] - a[1]) / 6)} ${r1(c[0] - (e[0] - b[0]) / 6)} ${r1(c[1] - (e[1] - b[1]) / 6)} ${r1(c[0])} ${r1(c[1])}`;
    }
    return `${d}Z`;
  };

  // Points inside a circle that keep some distance from each other.
  const spread = (count, radius, gap, cx = 100, cy = 100) => {
    const spots = [];
    for (let tries = 0; spots.length < count && tries < count * 60; tries += 1) {
      const angle = random() * TAU;
      const reach = Math.sqrt(random()) * radius;
      const spot = [cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach];
      if (spots.every(([x, y]) => Math.hypot(x - spot[0], y - spot[1]) > gap)) spots.push(spot);
    }
    return spots;
  };

  const grains = (count, radius, colors, { long = 7, wide = 3, cx = 100, cy = 100 } = {}) => {
    const byColor = new Map(colors.map((color) => [color, ""]));
    for (let i = 0; i < count; i += 1) {
      const angle = random() * TAU;
      const reach = Math.sqrt(random()) * radius;
      const [x, y] = [cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach];
      const turn = random() * TAU;
      const color = pick(colors);
      byColor.set(color, `${byColor.get(color)}M${r1(x)} ${r1(y)}l${r1(Math.cos(turn) * long)} ${r1(Math.sin(turn) * long)}`);
    }
    return [...byColor].map(([color, d]) => line(d, color, wide)).join("");
  };

  const dots = (count, radius, color, size = 1.4, cx = 100, cy = 100) =>
    spread(count, radius, size * 3, cx, cy).map(([x, y]) => circle(x, y, between(size * 0.7, size * 1.3), color)).join("");

  // A piece of food: shadow, body, and a lighter top.
  const chunk = (x, y, r, color, light, wobble = 0.2) => {
    const body = blobPath(x, y, r, wobble);
    return (
      path(body, "#2c0e1e", 'opacity=".22" transform="translate(1.5 3)"') +
      path(body, color) +
      path(blobPath(x - r * 0.2, y - r * 0.24, r * 0.55, 0.22), light, 'opacity=".55"')
    );
  };
  const chunks = (count, radius, size, gap, color, light) =>
    spread(count, radius, gap).map(([x, y]) => chunk(x, y, between(size * 0.82, size * 1.15), color, light)).join("");

  const coriander = (count, radius) =>
    spread(count, radius, 13)
      .map(([x, y]) => at(x, y, between(0, 360), `${circle(0, -3, 3.1, "#4f8f35")}${circle(-3, 1.4, 3, "#3f7a2b")}${circle(3, 1.4, 3, "#5fa040")}`, between(0.8, 1.2)))
      .join("");
  const cubes = (count, radius, size, colors, gap = size * 1.7) =>
    spread(count, radius, gap)
      .map(([x, y]) => at(x, y, between(0, 90), `<rect x="${-size / 2}" y="${-size / 2}" width="${size}" height="${size}" rx="${size * 0.22}" fill="${pick(colors)}"/>`))
      .join("");
  const sticks = (count, radius, colors, long = 15, wide = 4) =>
    spread(count, radius, 11).map(([x, y]) => at(x, y, between(0, 180), line(`M${-long / 2} 0h${long}`, pick(colors), wide))).join("");

  return { random, between, pick, blobPath, spread, grains, dots, chunk, chunks, coriander, cubes, sticks };
};

// ---- things that look the same in every dish --------------------------------
const plate = () =>
  circle(100, 103, 93, "#2c0e1e", 'opacity=".14"') +
  circle(100, 100, 93, "#d3dade") +
  circle(100, 100, 89, "#eef2f3") +
  circle(100, 100, 74, "#dfe5e8") +
  circle(100, 101, 72, "#f7f9f9");
const bowl = (inside, edge) =>
  circle(100, 104, 90, "#2c0e1e", 'opacity=".16"') +
  circle(100, 100, 90, "#c3ccd1") +
  circle(100, 100, 86, "#e8edef") +
  circle(100, 100, 77, "#aab5bb") +
  circle(100, 101, 75, edge) +
  circle(100, 102, 72, inside);
const bowlShine = line("M36 62A75 75 0 0 1 70 32", "#ffffff", 5, 'opacity=".75"');
const cup = (x, y, r, inside, top = "") =>
  circle(x, y + 2, r, "#2c0e1e", 'opacity=".18"') + circle(x, y, r, "#c3ccd1") + circle(x, y, r - 2.5, "#eef2f3") + circle(x, y, r - 5, inside) + top;
const curryLeaves = (x, y, turn, size = 1) =>
  at(x, y, turn, line("M0 20V-20", "#2f6b25", 1.6) + [[-6, 11, -58], [6, 6, 58], [-6, -1, -58], [6, -7, 58], [0, -20, 0]].map(([a, b, t]) => ellipse(a, b, 3.6, 8, t, "#3f7f2e")).join(""), size);
const cashew = (x, y, turn, size = 1) =>
  at(x, y, turn, path("M-9 -3C-7 -11 7 -11 9 -3C10 2 5 4 3 0C1 -4 -1 -4 -3 0C-5 4 -10 2 -9 -3Z", "#f0d9a4") + line("M-6 -5C-4 -8 4 -8 6 -5", "#fbeecb", 1.6), size);
const chilli = (x, y, turn, color = "#c4301c", size = 1) =>
  at(x, y, turn, path("M-15 -3C-6 -7 7 -5 17 5C5 6 -8 5 -15 3Z", color) + line("M-15 0L-20 -3", "#4c7f35", 2.6), size);
const lime = (x, y, r, turn = 0) =>
  at(x, y, turn, circle(0, 0, r, "#5d9a36") + circle(0, 0, r - 2.4, "#eef3c4") + [0, 60, 120, 180, 240, 300].map((a) => at(0, 0, a, path(`M0 -1.6L${r1(r * 0.3)} ${r1(-r * 0.7)}A${r1(r)} ${r1(r)} 0 0 0 ${r1(-r * 0.3)} ${r1(-r * 0.7)}Z`, "#b9d062"))).join(""));
const eggHalf = (x, y, turn, size = 1) =>
  at(x, y, turn, ellipse(1, 3, 17, 21, 0, "#2c0e1e", 'opacity=".2"') + ellipse(0, 0, 17, 21, 0, "#fffdf6") + circle(0, 3, 9.6, "#f2a81d") + circle(-2.4, 0.4, 4, "#ffc94f"), size);
const onionRing = (x, y, r) => circle(x, y, r, "none", 'stroke="#b5537f" stroke-width="2.6"') + circle(x, y, r - 3.4, "none", 'stroke="#e7b4cb" stroke-width="1.8"');

const riceBowl = (k, colors, { base = "#e2b463", edge = "#bd8a3d", count = 260 } = {}) => bowl(base, edge) + k.grains(count, 66, colors);
const chutney = "#f3f4ea";
const sambar = "#c5722a";

// ---- the dishes ---------------------------------------------------------------
const dishes = {
  meals: (k) =>
    plate() +
    path(k.blobPath(100, 112, 36, 0.09, 11), "#e6eae4") + k.grains(130, 31, ["#ffffff", "#f3f5ee", "#dfe5da"], { cx: 100, cy: 112, long: 6, wide: 2.8 }) +
    cup(50, 78, 21, sambar, circle(46, 74, 3.4, "#e39a3f") + circle(55, 81, 3, "#7a9a3a")) +
    cup(84, 47, 20, "#a63f1c", k.dots(5, 11, "#3f7a2b", 1.8, 84, 47)) +
    cup(126, 50, 20, "#7da548", k.dots(12, 12, "#e9f0d6", 1.7, 126, 50)) +
    cup(155, 82, 20, "#e7b73d", k.dots(6, 11, "#c58d1d", 1.8, 155, 82)) +
    circle(148, 137, 23, "#f3dd9a") + k.dots(16, 19, "#e0bd62", 2, 148, 137) +
    cup(52, 136, 18, "#f5e6c6", cashew(52, 137, 20, 0.7)),
  "masala-dosa": (k) =>
    plate() + cup(54, 64, 22, chutney, k.dots(6, 11, "#51612e", 1.3, 54, 64)) + cup(97, 42, 19, "#bf4324", k.dots(4, 9, "#e5744a", 2, 97, 42)) +
    at(104, 116, -24, `<rect x="-94" y="-21" width="188" height="48" rx="22" fill="#2c0e1e" opacity=".2"/><rect x="-94" y="-25" width="188" height="48" rx="23" fill="#d9912f"/><rect x="-90" y="-22" width="180" height="24" rx="12" fill="#edb351"/>${line("M-84 9C-40 17 40 17 84 7", "#b8701d", 3, 'opacity=".55"')}${k.spread(34, 80, 7, 0, 0).filter(([, y]) => Math.abs(y) < 19).map(([x, y]) => ellipse(x, y, k.between(2, 5), k.between(1.2, 2.6), k.between(-30, 30), "#a85f16", 'opacity=".5"')).join("")}${ellipse(88, -1, 9, 19, 0, "#f1c04f")}${circle(88, -5, 4, "#f7dc8a")}${circle(90, 6, 3, "#6a9a3a")}`),
  idli: (k) =>
    plate() + cup(145, 70, 24, sambar, circle(140, 66, 4, "#e7a045") + k.coriander(2, 0.1) + circle(150, 76, 3, "#7a9a3a")) + cup(149, 124, 20, chutney, k.dots(6, 10, "#51612e", 1.3, 149, 124)) +
    [[75, 70], [98, 121], [55, 124]].map(([x, y]) => circle(x + 1, y + 4, 31, "#2c0e1e", 'opacity=".2"') + circle(x, y, 31, "#e9ebe3") + circle(x, y - 1, 28.5, "#ffffff") + k.dots(16, 22, "#dfe3d6", 1.5, x, y) + ellipse(x - 8, y - 11, 11, 5, -32, "#ffffff")).join(""),
  vada: (k) =>
    plate() + cup(147, 62, 23, chutney, k.dots(6, 11, "#51612e", 1.3, 147, 62)) +
    [[77, 76, 37], [113, 128, 37]].map(([x, y, r]) => path(k.blobPath(x + 1, y + 4, r, 0.05, 12), "#2c0e1e", 'opacity=".22"') + path(k.blobPath(x, y, r, 0.05, 12), "#b8692a") + path(k.blobPath(x - 2, y - 3, r * 0.85, 0.06, 12), "#cf8439") + k.dots(22, r * 0.85, "#965018", 1.8, x, y) + k.dots(12, r * 0.8, "#e8a659", 1.8, x, y) + circle(x, y, 9.5, "#7b4013") + circle(x, y + 1.5, 7.4, "#f1f4f4")).join("") + curryLeaves(59, 137, 40, 0.75),
  pongal: (k) =>
    bowl("#eccf74", "#cfa644") + path(k.blobPath(100, 101, 54, 0.08, 12), "#f5dd8e") + k.grains(120, 56, ["#fbebb4", "#e6c25c", "#f5dd8e"], { long: 5, wide: 3.4 }) + k.dots(24, 56, "#4a3420", 1.6) +
    cashew(82, 82, 20) + cashew(123, 92, 130) + cashew(98, 124, 70) + cashew(66, 111, 200) + curryLeaves(126, 128, 60, 0.85) + ellipse(80, 72, 14, 5, -30, "#fff6d6", 'opacity=".8"'),
  poori: (k) =>
    plate() + cup(144, 137, 26, "#e4b53f", k.cubes(0, 1, 1, ["#fff"]) + circle(138, 132, 5, "#f4d878") + circle(150, 140, 4.6, "#f4d878") + circle(146, 128, 2.6, "#6a9a3a")) +
    [[73, 74, 37], [121, 72, 35], [82, 126, 36]].map(([x, y, r]) => circle(x + 1, y + 4, r, "#2c0e1e", 'opacity=".2"') + path(k.blobPath(x, y, r, 0.03, 12), "#d68b2d") + path(k.blobPath(x - 1, y - 2, r * 0.9, 0.04, 12), "#e9ab48") + ellipse(x - 9, y - 11, 14, 8, -30, "#f8d488", 'opacity=".9"') + k.dots(7, r * 0.75, "#bd7019", 2.3, x, y)).join(""),
  "filter-coffee": (k) =>
    circle(100, 104, 86, "#2c0e1e", 'opacity=".16"') + circle(100, 100, 86, "#b9c4ca") + circle(100, 100, 82, "#eaeff1") + circle(100, 100, 66, "#cbd4d8") + circle(100, 101, 63, "#dbe2e5") +
    circle(100, 104, 49, "#2c0e1e", 'opacity=".25"') + circle(100, 100, 49, "#b9c4ca") + circle(100, 100, 45, "#f3f6f7") + circle(100, 101, 41, "#8a4f25") + circle(100, 101, 38, "#b57a45") +
    path(k.blobPath(98, 99, 29, 0.12, 10), "#cf9c68") + k.dots(28, 33, "#ecd0ab", 2.4) + k.dots(14, 34, "#8f5529", 1.5) + line("M42 74A64 64 0 0 1 76 42", "#ffffff", 5, 'opacity=".9"'),
  "masala-tea": (k) =>
    plate() + circle(92, 97, 51, "#2c0e1e", 'opacity=".18"') + circle(90, 92, 51, "#cfe0e0") + circle(90, 92, 47, "#f4fafa") + circle(90, 93, 42, "#a45a26") + circle(90, 93, 39, "#c47a3c") + path(k.blobPath(86, 90, 25, 0.12, 10), "#d79457") + k.dots(16, 33, "#edc295", 2, 90, 93) +
    at(146, 146, -38, `<rect x="-29" y="-15" width="58" height="30" rx="7" fill="#c98f45"/><rect x="-26" y="-13" width="52" height="24" rx="5" fill="#e2b06a"/>${[-17, -6, 6, 17].map((x) => circle(x, -1, 2, "#b57a33")).join("")}`) + ellipse(148, 62, 6, 11, 30, "#a9bd6a") + ellipse(160, 73, 5.6, 10, 60, "#94ab55"),
  "sambar-rice": (k) =>
    bowl("#cf8a35", "#a8641f") + k.grains(170, 64, ["#e3a552", "#d59040", "#efbc72", "#bd7529"], { long: 6, wide: 3.6 }) + k.cubes(7, 52, 11, ["#e5762b", "#ee8c3c"], 24) + k.sticks(5, 48, ["#7f9f45", "#6c8f3a"], 24, 7) + k.spread(6, 50, 22).map(([x, y]) => circle(x, y, 6, "#d886a4") + circle(x - 1, y - 1, 3.4, "#f0bccf")).join("") + curryLeaves(120, 78, 35, 0.85) + k.coriander(6, 54),
  "lemon-rice": (k) =>
    riceBowl(k, ["#ffe169", "#f7cd3a", "#fff0a0", "#e9b820"], { base: "#f0c435", edge: "#c99a1a" }) + k.spread(9, 54, 20).map(([x, y]) => ellipse(x, y, 6.4, 4.6, k.between(0, 180), "#b8763a") + ellipse(x - 1, y - 1, 3.6, 2.2, 20, "#dba568")).join("") + k.dots(18, 58, "#33241b", 1.7) + curryLeaves(74, 124, -40, 0.9) + chilli(122, 74, 24) + lime(138, 122, 15, 12),
  "curd-rice": (k) =>
    bowl("#fbfbf6", "#dfe3da") + path(k.blobPath(100, 101, 58, 0.06, 12), "#ffffff") + k.grains(90, 58, ["#f0f2ea", "#ffffff", "#e6e9de"], { long: 5, wide: 3.4 }) + k.spread(18, 56, 11).map(([x, y]) => circle(x, y, 3.7, "#b71f3d") + circle(x - 1, y - 1.2, 1.3, "#f08ca0")).join("") + k.dots(16, 56, "#33241b", 1.6) + curryLeaves(116, 84, 40, 0.9) + chilli(82, 126, -18, "#4b8a34", 0.9) + k.coriander(5, 52),
  "chicken-biryani": (k) => riceBowl(k, ["#f5dfac", "#eab95c", "#fbeecb", "#d18a34"]) + k.chunks(6, 46, 16, 33, "#8d431c", "#c9763a") + k.spread(13, 58, 13).map(([x, y]) => at(x, y, k.between(0, 360), line("M-6 0C-2 -5 3 4 7 -1", "#5d2c14", 2.4))).join("") + k.coriander(8, 58) + bowlShine,
  "mutton-biryani": (k) => riceBowl(k, ["#efd295", "#dba04a", "#f9e6bb", "#b9732a"], { base: "#d39e4c", edge: "#a97330" }) + k.chunks(6, 44, 17, 33, "#5f2c17", "#94502c") + eggHalf(128, 76, 28, 0.9) + k.coriander(9, 58) + bowlShine,
  "egg-biryani": (k) => riceBowl(k, ["#f5dfac", "#eab95c", "#fbeecb", "#d18a34"]) + eggHalf(78, 88, -22, 1.05) + eggHalf(122, 112, 34, 1.05) + k.spread(12, 58, 13).map(([x, y]) => at(x, y, k.between(0, 360), line("M-6 0C-2 -5 3 4 7 -1", "#5d2c14", 2.4))).join("") + k.coriander(7, 58) + bowlShine,
  "veg-biryani": (k) => riceBowl(k, ["#f7e6bb", "#f0cc7c", "#ffffff", "#e0a848"], { base: "#e9c67c", edge: "#bd9140" }) + k.cubes(9, 56, 9, ["#e8772a", "#f08f42"], 21) + k.sticks(9, 56, ["#5f9a3c", "#4d8731"], 13, 4.6) + k.spread(13, 58, 12).map(([x, y]) => circle(x, y, 4.2, "#77ad45") + circle(x - 1.2, y - 1.2, 1.6, "#b7d88a")).join("") + cashew(88, 78, 40, 0.9) + cashew(122, 118, 150, 0.9) + bowlShine,
  "chicken-65": (k) => plate() + k.chunks(13, 50, 15.5, 25, "#b3331b", "#e8703a") + curryLeaves(74, 72, -30, 0.9) + curryLeaves(128, 126, 65, 0.85) + chilli(110, 68, 28, "#4b8a34", 0.85) + lime(152, 74, 15, 20) + onionRing(52, 132, 11),
  parotta: (k) =>
    plate() + cup(148, 60, 25, "#b65a22", circle(143, 56, 4, "#dd8d3f") + circle(153, 65, 3.4, "#dd8d3f") + circle(150, 53, 2.6, "#5f9a3c")) +
    [[86, 78, 42], [100, 126, 43]].map(([x, y, r], index) => {
      let d = `M${x} ${y}`;
      for (let t = 0; t < 34; t += 1) { const a = t * 0.72 + index; const reach = (t / 34) * (r - 4) + k.between(-0.8, 0.8); d += `L${r1(x + Math.cos(a) * reach)} ${r1(y + Math.sin(a) * reach)}`; }
      return path(k.blobPath(x + 1, y + 4, r, 0.04, 14), "#2c0e1e", 'opacity=".2"') + path(k.blobPath(x, y, r, 0.04, 14), "#e4b468") + path(k.blobPath(x, y - 1, r * 0.92, 0.05, 14), "#f2cf8d") + line(d, "#cf9340", 2.3) + k.dots(12, r * 0.85, "#a8601d", 3, x, y);
    }).join(""),
  "kothu-parotta": (k) => plate() + k.spread(54, 60, 9).map(([x, y]) => at(x, y, k.between(0, 180), `<rect x="-9" y="-4.5" width="${r1(k.between(12, 20))}" height="${r1(k.between(6, 10))}" rx="2.4" fill="${k.pick(["#e2ad5c", "#c98638", "#f0ca86", "#a9632a"])}"/>`)).join("") + k.chunks(6, 48, 8.5, 26, "#8d431c", "#c9763a") + k.spread(9, 54, 17).map(([x, y]) => path(k.blobPath(x, y, 6, 0.3, 7), k.pick(["#ffd34f", "#fffaf0"]))).join("") + k.coriander(8, 54) + curryLeaves(74, 70, -20, 0.8) + onionRing(136, 128, 10) + chilli(122, 74, 30, "#4b8a34", 0.8),
  "chicken-curry": (k) => bowl("#a8441d", "#7f2f12") + path(k.blobPath(100, 101, 60, 0.07, 12), "#b9532496") + k.dots(18, 62, "#e08a3a", 3.2) + k.chunks(6, 42, 18, 34, "#7c3516", "#c26c37") + curryLeaves(122, 74, 40, 0.8) + k.coriander(9, 58) + bowlShine,
  "egg-curry": (k) => bowl("#c8571f", "#983c12") + k.dots(20, 62, "#ef9a45", 3) + eggHalf(76, 84, -20, 1.15) + eggHalf(125, 92, 26, 1.15) + eggHalf(97, 130, 84, 1.05) + k.coriander(9, 60) + bowlShine,
  "fish-fry": (k) =>
    plate() + at(100, 102, -22, `${path("M-66 4C-50 -30 10 -36 44 -8L74 -28C70 -10 70 12 76 30L44 12C10 38 -48 34 -66 4Z", "#2c0e1e", 'opacity=".2" transform="translate(1 5)"')}${path("M-66 2C-50 -32 10 -38 44 -10L74 -30C70 -12 70 10 76 28L44 10C10 36 -48 32 -66 2Z", "#a23a1a")}${path("M-58 0C-42 -24 8 -28 38 -7C8 6 -34 12 -58 0Z", "#cf6a30")}${[-26, -6, 14].map((x) => line(`M${x} -20C${x + 7} -6 ${x + 7} 6 ${x} 19`, "#6b2410", 3.4)).join("")}${circle(-49, -4, 4.4, "#fdf6e8")}${circle(-49, -4, 2.2, "#2c0e1e")}`) + k.dots(18, 46, "#5b1f0d", 1.6) + lime(146, 146, 17, 10) + lime(54, 56, 14, 40) + onionRing(148, 60, 12) + onionRing(130, 48, 9) + k.coriander(4, 40),
  naan: (k) =>
    plate() + [[74, 92, -18], [122, 108, 14]].map(([x, y, turn]) => at(x, y, turn, `${path("M0 -62C24 -50 40 -6 33 26C27 52 -27 52 -33 26C-40 -6 -24 -50 0 -62Z", "#2c0e1e", 'opacity=".2" transform="translate(1 5)"')}${path("M0 -62C24 -50 40 -6 33 26C27 52 -27 52 -33 26C-40 -6 -24 -50 0 -62Z", "#e6bd78")}${path("M0 -54C19 -42 33 -4 27 22C21 44 -21 44 -27 22C-33 -4 -19 -42 0 -54Z", "#f5dba6")}${k.spread(11, 38, 11, 0, 0).filter(([a, b]) => Math.abs(a) < 24 && b > -40).map(([a, b]) => ellipse(a, b, k.between(3, 6.5), k.between(2, 4), k.between(0, 180), "#9a5a22", 'opacity=".75"')).join("")}${ellipse(-7, -8, 9, 5, -20, "#fff3c4")}`)).join("") + k.coriander(6, 44),
  "paneer-butter-masala": (k) => bowl("#e2662a", "#b3451a") + k.dots(16, 62, "#f59a55", 3) + k.spread(8, 46, 27).map(([x, y]) => at(x, y, k.between(0, 90), `<rect x="-10" y="-7" width="22" height="22" rx="4.5" fill="#2c0e1e" opacity=".2"/><rect x="-11" y="-11" width="22" height="22" rx="4.5" fill="#f4e7cf"/><rect x="-9" y="-9" width="15" height="13" rx="3.5" fill="#ffffff"/>`)).join("") + line("M52 122C70 142 98 146 124 134S152 104 146 84", "#fff4e2", 4, 'opacity=".9"') + k.coriander(7, 54) + bowlShine,
  "dal-tadka": (k) => bowl("#eebb36", "#c5901a") + path(k.blobPath(100, 101, 58, 0.07, 12), "#f6cd57") + k.dots(40, 60, "#d99c1e", 2.6) + path(k.blobPath(104, 96, 27, 0.26, 10), "#c4641d", 'opacity=".55"') + chilli(88, 86, 32) + chilli(121, 106, -30) + k.spread(8, 34, 14).map(([x, y]) => ellipse(x, y, 5.4, 3, k.between(0, 180), "#9c5618")).join("") + k.dots(14, 40, "#3a2618", 1.5) + k.coriander(6, 56) + bowlShine,
  "tandoori-chicken": (k) =>
    plate() + [[78, 88, -30, 1.04], [118, 116, 32, 1]].map(([x, y, turn, size]) => at(x, y, turn, `${path("M-6 48L6 48L9 14C32 8 38 -20 22 -38C6 -54 -26 -48 -32 -24C-37 -2 -22 12 -9 14Z", "#2c0e1e", 'opacity=".2" transform="translate(2 5)"')}<rect x="-6" y="10" width="12" height="42" rx="5" fill="#f3e7d2"/>${circle(-4, 52, 6, "#f3e7d2")}${circle(4, 52, 6, "#f3e7d2")}${path("M-9 18C-24 14 -38 -2 -32 -24C-26 -48 6 -54 22 -38C38 -20 32 10 9 18Z", "#c23a17")}${path("M-14 4C-26 -4 -28 -20 -20 -30C-10 -42 10 -42 18 -30C8 -32 -14 -22 -14 4Z", "#ea7436")}${line("M-24 -16L-6 -2M-14 -32L12 -10M4 -42L24 -20", "#5b1a0b", 4.6)}`, size)).join("") + lime(150, 66, 16, 15) + onionRing(56, 146, 11) + onionRing(74, 152, 8) + k.coriander(4, 60),
  noodles: (k) =>
    bowl("#d9a24a", "#a97328") +
    Array.from({ length: 46 }, () => { const a = k.random() * TAU; const d = Math.sqrt(k.random()) * 46; const [x, y] = [100 + Math.cos(a) * d, 101 + Math.sin(a) * d]; const s = k.between(14, 24); return at(x, y, k.between(0, 360), line(`M${-s} 0C${-s / 2} ${-s * 0.8} ${s / 4} ${s * 0.7} ${s} ${r1(k.between(-8, 8))}`, k.pick(["#f0c878", "#e2ae55", "#f8dc9f", "#c98d38"]), 3.6)); }).join("") +
    k.sticks(9, 54, ["#e8772a", "#f08f42"], 16, 3.6) + k.sticks(9, 54, ["#5f9a3c", "#8abf55"], 14, 3.6) + k.sticks(5, 50, ["#8a3f7a"], 12, 3.4) + k.spread(9, 56, 15).map(([x, y]) => circle(x, y, 4, "none", 'stroke="#6fae46" stroke-width="2.4"')).join("") + bowlShine,
  "fried-rice": (k) => riceBowl(k, ["#fffaf0", "#f6e8c8", "#ecd49c", "#fff"], { base: "#ecd6a4", edge: "#c2a060" }) + k.cubes(11, 58, 8, ["#e8772a", "#f08f42"], 18) + k.sticks(10, 58, ["#5f9a3c", "#4d8731"], 11, 4.4) + k.spread(8, 52, 20).map(([x, y]) => path(k.blobPath(x, y, 7.4, 0.28, 7), "#ffd34f") + path(k.blobPath(x - 1, y - 1, 3.8, 0.3, 6), "#fff0b0")).join("") + k.spread(8, 56, 15).map(([x, y]) => circle(x, y, 3.8, "none", 'stroke="#6fae46" stroke-width="2.4"')).join("") + bowlShine,
  "gobi-manchurian": (k) => plate() + path(k.blobPath(100, 102, 58, 0.08, 12), "#8a2a12", 'opacity=".85"') + k.spread(10, 46, 27).map(([x, y]) => [[0, -7], [-7, 3], [7, 3], [0, 6]].map(([a, b]) => k.chunk(x + a, y + b, 8.6, "#8e2f14", "#d6622c", 0.12)).join("")).join("") + k.spread(14, 52, 13).map(([x, y]) => circle(x, y, 3.8, "none", 'stroke="#7dbb52" stroke-width="2.6"')).join("") + k.dots(16, 52, "#f6e6c4", 1.6),
  "chilli-chicken": (k) => plate() + path(k.blobPath(100, 102, 57, 0.08, 12), "#7c2c14", 'opacity=".8"') + k.chunks(9, 46, 15, 28, "#93371a", "#dc7638") + k.cubes(8, 52, 14, ["#4f9438", "#63aa46"], 26) + k.cubes(5, 48, 12, ["#e6a9c4", "#f3cfde"], 28) + chilli(76, 76, 20, "#4b8a34", 0.9) + chilli(126, 124, -36, "#c4301c", 0.9) + k.dots(14, 50, "#f6e6c4", 1.5),
  "banana-bajji": (k) => plate() + cup(149, 66, 23, chutney, k.dots(6, 11, "#51612e", 1.3, 149, 66)) + [[82, 68, -16], [92, 104, -10], [96, 141, -14]].map(([x, y, turn]) => at(x, y, turn, `${ellipse(1, 5, 50, 17, 0, "#2c0e1e", 'opacity=".2"')}${path(k.blobPath(0, 0, 17, 0.06, 12), "#d98d22", 'transform="scale(2.9 1)"')}${path(k.blobPath(-1, -3, 13, 0.08, 12), "#f0b242", 'transform="scale(3 1)"')}${k.spread(9, 40, 9, 0, 0).filter(([, b]) => Math.abs(b) < 11).map(([a, b]) => circle(a, b, 2.4, "#b9690f")).join("")}`)).join(""),
  samosa: (k) => plate() + cup(148, 140, 24, "#5f9a3c", k.dots(6, 12, "#a4cf74", 2, 148, 140)) + [[80, 80, -8], [104, 128, 172]].map(([x, y, turn]) => at(x, y, turn, `${path("M0 -44C4 -46 8 -44 10 -40L46 22C48 28 44 32 38 32H-38C-44 32 -48 28 -46 22L-10 -40C-8 -44 -4 -46 0 -44Z", "#2c0e1e", 'opacity=".2" transform="translate(1 5)"')}${path("M0 -44C4 -46 8 -44 10 -40L46 22C48 28 44 32 38 32H-38C-44 32 -48 28 -46 22L-10 -40C-8 -44 -4 -46 0 -44Z", "#cf8730")}${path("M0 -38L36 20C16 26 -16 26 -36 20Z", "#ebae55")}${line("M-38 27C-20 33 20 33 38 27", "#a9651a", 3.4)}${k.spread(9, 26, 9, 0, 4).map(([a, b]) => circle(a, b, 2.1, "#bb7420")).join("")}`)).join(""),
  halwa: (k) => plate() + [[74, 82, -12], [122, 80, 14], [96, 126, 4]].map(([x, y, turn]) => at(x, y, turn, `<rect x="-24" y="-17" width="48" height="42" rx="9" fill="#2c0e1e" opacity=".2"/><rect x="-24" y="-22" width="48" height="42" rx="9" fill="#9c3a12"/><rect x="-22" y="-21" width="44" height="32" rx="8" fill="#cf6420"/>${path("M-15 -16H4C0 -10 -10 -6 -17 -6Z", "#f3a55a", 'opacity=".9"')}${cashew(4, 0, 20, 0.85)}`)).join("") + k.spread(6, 60, 26).map(([x, y]) => ellipse(x, y, 4, 2.2, k.between(0, 180), "#8bb04a")).join(""),
  kesari: (k) => bowl("#f0871d", "#c4610e") + path(k.blobPath(100, 100, 56, 0.07, 12), "#f79a34") + k.dots(70, 58, "#ffbf6b", 2) + k.dots(30, 58, "#d96c10", 2) + cashew(80, 82, 30) + cashew(124, 90, 140) + cashew(100, 124, 80) + k.spread(6, 46, 24).map(([x, y]) => ellipse(x, y, 5.4, 4.2, k.between(0, 180), "#5a2a1c") + ellipse(x - 1, y - 1, 2.2, 1.4, 0, "#a86a54")).join("") + bowlShine,
  "gulab-jamun": (k) => bowl("#d58a2b", "#a8641a") + ellipse(100, 120, 52, 32, 0, "#e6a548", 'opacity=".7"') + [[78, 82, 25], [126, 92, 25], [95, 130, 25]].map(([x, y, r]) => circle(x + 1, y + 5, r, "#2c0e1e", 'opacity=".25"') + circle(x, y, r, "#6d2b12") + circle(x - 2, y - 3, r * 0.82, "#8f3f1c") + ellipse(x - 8, y - 11, 8, 4.6, -32, "#d99466")).join("") + k.spread(12, 52, 14).map(([x, y]) => ellipse(x, y, 3.8, 2, k.between(0, 180), "#9dbb55")).join("") + bowlShine,
  payasam: (k) => bowl("#f8ead0", "#dcc39a") + Array.from({ length: 26 }, () => { const a = k.random() * TAU; const d = Math.sqrt(k.random()) * 50; return at(100 + Math.cos(a) * d, 101 + Math.sin(a) * d, k.between(0, 360), line("M-13 0C-6 -7 5 7 13 -1", "#fffaf0", 2.6)); }).join("") + k.sticks(12, 54, ["#e8962a"], 7, 1.6) + cashew(80, 84, 20) + cashew(121, 96, 120) + cashew(92, 126, 60) + k.spread(6, 48, 24).map(([x, y]) => ellipse(x, y, 5.6, 4.4, k.between(0, 180), "#6b3322") + ellipse(x - 1, y - 1, 2.2, 1.4, 0, "#b3775e")).join("") + bowlShine,
};

mkdirSync(`${PUBLIC}dishes`, { recursive: true });
for (const [name, draw] of Object.entries(dishes)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${draw(kit(name))}</svg>`;
  writeFileSync(`${PUBLIC}dishes/${name}.svg`, svg.replace(/ \/>/g, "/>"));
}

// ---- the banana leaf: tip on the left, cut edge on the right, as it is laid ------
const EDGE = "M14 262C64 196 128 142 214 102C300 62 420 34 560 28C612 26 640 30 652 32L661 58L676 33C780 36 890 52 972 84C986 150 990 226 988 266C987 330 982 392 966 442C900 470 800 488 700 492L688 466L672 493C640 495 600 496 560 494C430 488 312 462 226 424C130 380 62 326 14 262Z";
const veins = (side) => {
  let d = "";
  for (let x = 48; x < 1010; x += 15) d += `M${x} 262C${x + 8} ${262 + side * 90} ${x - 14} ${262 + side * 190} ${x - 58} ${262 + side * 262}`;
  return d;
};
writeFileSync(
  `${PUBLIC}leaf.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 520"><defs><clipPath id="c"><path d="${EDGE}"/></clipPath></defs>` +
    path(EDGE, "#2c0e1e", 'opacity=".16" transform="translate(4 12)"') + path(EDGE, "#3d8b3d") +
    `<g clip-path="url(#c)">${path("M0 0H1000V262H0Z", "#4a9a45")}${line(veins(-1) + veins(1), "#2f7733", 2.2, 'opacity=".55"')}${line(veins(-1).replace(/M(\d+) /g, (_, x) => `M${Number(x) + 6} `), "#74b862", 2.4, 'opacity=".4"')}` +
    `${path("M0 262C200 254 700 250 1000 246V280C700 274 200 270 0 262Z", "#a9cf70")}${line("M20 262C300 258 700 257 1000 256", "#d9ecae", 3)}</g>${line(EDGE, "#2f7733", 3, 'opacity=".7"')}</svg>`,
);
console.log(`Drew ${Object.keys(dishes).length} dishes and the leaf`);

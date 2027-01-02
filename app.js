"use strict";

const app = document.getElementById("app");
const KEY = "cviceni-v1";
const ROUNDS = 6;

// Zapnutí nebo vypnutí hry: on: true = zobrazí se, on: false = je schovaná.
const GAMES = {
  listen:  { on: false, icon: "👂", name: "Poslouchej", start: gameListen },
  same:    { on: false, icon: "🔍", name: "Najdi",      start: gameSame },
  pairs:   { on: false, icon: "🃏", name: "Dvojice",    start: gamePairs },
  speak:   { on: false, icon: "💬", name: "Řekni",      start: gameSpeak },
  letters: { on: true,  icon: "letters", name: "Písmena",    start: () => fieldGame("letters") },
  arrows:  { on: true,  icon: "arrows", name: "Šipky",      start: () => fieldGame("arrows") },
  puzzle:  { on: true,  icon: "puzzle", name: "Obrazce", start: gamePuzzle },
  colors:  { on: true,  icon: "puzzle", name: "Barvy",   start: gameColors }
};
// Sekce na úvodní stránce: [název, barva, hry]. Sekce bez zapnuté hry se nezobrazí.
const SECTIONS = [
  ["Hledání", "green", ["letters", "arrows", "same"]],
  ["Skládání", "sand", ["puzzle", "colors"]],
  ["Paměť", "green", ["pairs"]],
  ["Řeč", "sand", ["listen", "speak"]]
];
const ACTIVE = Object.keys(GAMES).filter(g => GAMES[g].on);

/* ---------- Uložená data (zůstávají jen v tomto zařízení) ---------- */

function cleanState(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const out = { rate: 0.8, left: false, max: 3, level: {}, log: {} };
  if ([0.6, 0.8, 1].includes(s.rate)) out.rate = s.rate;
  if ([1, 2, 3].includes(s.max)) out.max = s.max;
  out.left = s.left === true;
  for (const g in GAMES) {
    const l = s.level && s.level[g];
    out.level[g] = [1, 2, 3].includes(l) ? l : 1;
  }
  for (const day in s.log || {}) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    out.log[day] = {};
    for (const g in GAMES) out.log[day][g] = Math.max(0, Number(s.log[day] && s.log[day][g]) || 0);
  }
  return out;
}
function load() {
  try { return cleanState(JSON.parse(localStorage.getItem(KEY))); }
  catch { return cleanState(null); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* cvičit jde i bez ukládání */ }
}
let state = load();

function dayKey(d) {
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
const today = () => dayKey(new Date());
function logDone(game) {
  const day = state.log[today()] || (state.log[today()] = {});
  day[game] = (day[game] || 0) + 1;
  save();
}
const levelOf = game => Math.min(state.level[game], state.max);
function setLevel(game, change) {
  state.level[game] = Math.max(1, Math.min(state.max, levelOf(game) + change));
  save();
}

/* ---------- Hlas ---------- */

const synth = window.speechSynthesis;
const voices = () => (synth ? synth.getVoices() : []);
const czechVoice = () => voices().find(v => v.lang.toLowerCase().startsWith("cs"));
const voiceMissing = () => !synth || (voices().length > 0 && !czechVoice());

function say(text) {
  if (!synth) return;
  if (synth.speaking || synth.pending) synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "cs-CZ";
  u.rate = state.rate;
  const v = czechVoice();
  if (v) u.voice = v;
  synth.speak(u);
}

/* ---------- Pomocné funkce ---------- */

// Každá nová obrazovka zruší čekající kroky té předchozí.
let timers = [];
let shownAt = 0;
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
function show(...nodes) {
  shownAt = performance.now();
  timers.forEach(clearTimeout);
  timers = [];
  app.replaceChildren(...nodes);
  window.scrollTo(0, 0);
}
function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
}
// Vlastní ikony, aby aplikace vypadala na každém zařízení stejně.
const ICONS = {
  home: '<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9.5a4 4 0 010 5M18 7a7.5 7.5 0 010 10"/>',
  help: '<path d="M9 17c0-2-3-3.5-3-7.5a6 6 0 0112 0c0 4-3 5.5-3 7.5zM10 20.5h4"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  again: '<path d="M19 12a7 7 0 11-2.2-5.1M19 4v4h-4"/>',
  leaf: '<path d="M7 17C4 10 10 4 20 4c0 10-6 16-13 13zM4 20l9-9"/>',
  right: '<path d="M4 12h16M13 5l7 7-7 7"/>',
  puzzle: '<circle cx="12" cy="12" r="9.5"/><path d="M12 2.5v19M2.5 12h19"/>',
  letters: '<rect x="2.5" y="2.5" width="19" height="19" rx="5"/><text x="12" y="16.2" text-anchor="middle">A</text>',
  arrows: '<rect x="2.5" y="2.5" width="19" height="19" rx="5"/><path d="M7.5 12h9M13 8.5l3.5 3.5-3.5 3.5"/>'
};
function icon(name) {
  const n = el("span", { className: "ico" });
  n.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  return n;
}
// Obrázek: název vlastní ikony, nebo emoji ze slovníku v data.js.
const pic = p => el("div", { className: "pic" }, ICONS[p] ? icon(p) : p);
function button(label, onclick, className, ...kids) {
  const b = el("button", { type: "button", className: className || "" }, ...kids);
  // Dvojité klepnutí nesmí omylem vybrat něco na právě otevřené obrazovce.
  b.onclick = () => { if (performance.now() - shownAt > 600) onclick(); };
  if (label) b.setAttribute("aria-label", label);
  return b;
}
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function bar(repeat, done, total) {
  const dots = el("div", { className: "dots" });
  for (let i = 0; i < total; i++) dots.append(el("i", { className: i < done ? "on" : "" }));
  return el("div", { className: "bar" },
    button("", home, "", icon("home"), "Domů"),
    button("", repeat, "say", icon("sound"), "Přečíst"),
    dots);
}

/* ---------- Úvod a konec ---------- */

// Malá ukázka hry na dlaždici.
function preview(game) {
  const grid = (signs, target) => signs.map((s, i) => {
    const x = i % 3 * 44 + 2, y = Math.floor(i / 3) * 44 + 2;
    return `<rect class="${s === target ? "on" : ""}" x="${x}" y="${y}" width="40" height="40" rx="9"/>` + (typeof s === "string"
      ? `<text x="${x + 20}" y="${y + 29.5}" text-anchor="middle">${s}</text>`
      : `<path transform="translate(${x + 20} ${y + 20}) rotate(${s})" d="M-11 0H11M3-8l8 8-8 8"/>`);
  }).join("");
  const block = (x, y, view) => `<svg class="block" x="${x}" y="${y}" width="42" height="42" viewBox="${view} 50 50"><rect width="100" height="100"/><path d="${SHAPES[0][1]}"/></svg><rect class="edge" x="${x}" y="${y}" width="42" height="42"/>`;
  const art = {
    letters: () => grid(["K", "A", "O", "A", "K", "O"], "A"),
    arrows: () => grid([270, 0, 270, 0, 270, 270], 0),
    puzzle: () => block(14, 2, "0 0") + block(14, 44, "0 50") + block(56, 44, "50 50") + block(74, 1, "50 0"),
    colors: () => ["červená", "modrá", "žlutá"].map((c, i) => {
      const x = i * 44 + 3, ball = (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="9" fill="${COLORS[c]}"/>`;
      return `<rect x="${x}" y="36" width="38" height="48" rx="10" style="stroke:${COLORS[c]};stroke-width:5"/>`
        + ball(x + 19, 69) + (i === 1 ? ball(x + 19, 16) : ball(x + 19, 50));
    }).join("")
  }[game];
  if (!art) return pic(GAMES[game].icon);
  const n = el("div", { className: "mini" });
  n.innerHTML = `<svg viewBox="0 0 132 88" aria-hidden="true">${art()}</svg>`;
  return n;
}
// Lístek za každý den tohoto týdne, kdy se cvičilo. Bez čísel, vynechaný den jen zůstane prázdný.
function week() {
  const row = el("div", { className: "week" }, "Tento týden");
  const day = new Date();
  day.setDate(day.getDate() - (day.getDay() + 6) % 7);
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const on = Object.values(state.log[dayKey(day)] || {}).some(n => n > 0);
    if (on) count++;
    const leaf = icon("leaf");
    if (on) leaf.classList.add("on");
    row.append(leaf);
    day.setDate(day.getDate() + 1);
  }
  row.setAttribute("role", "img");
  row.setAttribute("aria-label", `Tento týden, dny cvičení: ${count}`);
  return row;
}

function home() {  if (synth) synth.cancel();
  document.body.classList.toggle("left", state.left);
  document.body.classList.remove("sand");
  const grid = el("div", { className: "home" });
  for (const [name, color, keys] of SECTIONS) {
    const games = keys.filter(k => GAMES[k].on);
    if (!games.length) continue;
    const tiles = el("div", { className: "tiles" });
    for (const g of games) tiles.append(button("", () => {
      document.body.classList.toggle("sand", color === "sand");   // hra má barvu své sekce
      GAMES[g].start();
    }, "", preview(g), GAMES[g].name));
    const section = el("section", { className: color }, el("h2", { textContent: name }), tiles);
    section.style.flexGrow = games.length;       // sekce s více hrami je širší
    grid.append(section);
  }
  const nodes = [el("header", { className: "top" },
    el("h1", { textContent: "Cvičení pro mozek" }),
    button("", helper, "small", icon("gear"), " Pro pomocníka")), grid, week()];
  if (voiceMissing()) nodes.push(el("div", { className: "note", textContent: "V zařízení chybí český hlas. Nastavení najdete v části Pro pomocníka." }));
  show(...nodes);
}

function finish(game) {
  show(
    el("div", { className: "big" }, pic("leaf"), el("h1", { textContent: "Hotovo" })),
    el("div", { className: "actions two" },
      button("", home, "next", icon("home"), "Konec"),
      button("", () => GAMES[game].start(), "", icon("again"), "Znovu"))
  );
  say("Hotovo. Teď si odpočiňte.");
}

/* ---------- Poslouchej a Najdi: výběr z obrázků ---------- */

function gameListen() { choiceGame("listen"); }
function gameSame() { choiceGame("same"); }

function choiceGame(game) {
  const targets = shuffle(WORDS).slice(0, ROUNDS);
  let streak = 0, misses = 0;

  function round(i) {
    if (i >= targets.length) return finish(game);
    const target = targets[i];
    const count = levelOf(game) + 1;               // 2, 3 nebo 4 obrázky
    // Na nejvyšší úrovni jsou nabízené obrázky ze stejné skupiny, tedy podobnější.
    const others = WORDS.filter(w => w !== target);
    const near = others.filter(w => w.group === target.group);
    const far = others.filter(w => w.group !== target.group);
    const pool = count === 4 ? [...shuffle(near), ...shuffle(far)] : shuffle(far);
    const options = shuffle([target, ...pool.slice(0, count - 1)]);

    const ask = () => say(game === "listen" ? `Ukažte: ${target.word}.` : "Najděte stejný obrázek.");
    let wrong = 0, locked = false;
    const grid = el("div", { className: `grid n${count}` });

    for (const o of options) {
      const b = button(o.word, () => {
        if (locked || b.classList.contains("no")) return;
        if (o === target) {
          locked = true;
          b.classList.add("ok");
          say(`Ano, ${target.word}.`);
          logDone(game);
          if (wrong === 0) { streak++; misses = 0; } else { misses++; streak = 0; }
          if (streak === 3) { setLevel(game, 1); streak = 0; }
          if (misses === 2) { setLevel(game, -1); misses = 0; }
          later(() => round(i + 1), 2600);
        } else {
          wrong++;
          b.classList.add("no");                    // špatný obrázek jen zbledne
          ask();
        }
      }, "", pic(o.pic));
      grid.append(b);
    }

    const nodes = [bar(ask, i, targets.length)];
    if (game === "same") nodes.push(el("div", { className: "target" }, pic(target.pic)));
    else if (voiceMissing()) nodes.push(el("div", { className: "word", textContent: target.word }));
    show(...nodes, grid);
    ask();
  }
  round(0);
}

/* ---------- Dvojice ---------- */

function gamePairs() {
  const count = levelOf("pairs") + 1;              // 2, 3 nebo 4 dvojice
  const words = shuffle(WORDS).slice(0, count);
  const grid = el("div", { className: `grid n${count * 2}` });
  const ask = () => say("Najděte dva stejné obrázky.");
  const top = bar(ask, 0, count);
  let open = [], found = 0, errors = 0, locked = false;

  function turn(card, up) {
    card.b.replaceChildren(pic(up ? card.w.pic : "❔"));
    card.b.classList.toggle("back", !up);
    card.b.setAttribute("aria-label", up ? card.w.word : "Zakrytá karta");
  }
  for (const w of shuffle([...words, ...words])) {
    const card = { w, done: false };
    card.b = button("", () => {
      if (locked || card.done || open.includes(card)) return;
      turn(card, true);
      open.push(card);
      say(w.word);
      if (open.length < 2) return;
      const [a, b] = open;
      if (a.w === b.w) {
        a.done = b.done = true;
        a.b.classList.add("ok");
        b.b.classList.add("ok");
        open = [];
        top.querySelectorAll(".dots i")[found].classList.add("on");
        found++;
        if (found === count) {
          logDone("pairs");
          if (errors <= count) setLevel("pairs", 1);
          else if (errors > count * 3) setLevel("pairs", -1);
          later(() => finish("pairs"), 2600);
        }
      } else {
        errors++;
        locked = true;
        later(() => { turn(a, false); turn(b, false); open = []; locked = false; }, 2500);
      }
    });
    turn(card, false);
    grid.append(card.b);
  }
  show(top, grid);
  ask();
}

/* ---------- Písmena a Šipky: najdi v poli všechny stejné znaky ---------- */

// Hledané písmeno a písmena, která jsou mu podobná (pro nejvyšší úroveň).
const LETTERS = { A: "VHMN", B: "PRDE", E: "FBHL", K: "XRHY", M: "NHWA", O: "CGQD", R: "PBKD", S: "CGZB", T: "FILY", Z: "NSXT" };
const ARROWS = [[0, "doprava"], [90, "dolů"], [180, "doleva"], [270, "nahoru"]];
const FIELD = {                                     // úroveň: [sloupce na šířku, řádky, kolik znaků hledat]
  1: [4, 3, 3],
  2: [5, 4, 4],
  3: [6, 5, 6]
};

function fieldTask(game, level) {
  if (game === "letters") {
    const all = Object.keys(LETTERS);
    const letter = shuffle(all)[0];
    const similar = [...LETTERS[letter]];
    const others = level === 3 ? similar : shuffle(all.filter(l => l !== letter && !similar.includes(l))).slice(0, level + 1);
    return { target: letter, others, ask: `Najděte všechna písmena ${letter}.`, name: l => l,
      draw: l => el("div", { className: "sign", textContent: l }) };
  }
  const [target, word] = shuffle(ARROWS)[0];
  const others = ARROWS.map(a => a[0]).filter(a => a !== target);
  return { target, others: level === 1 ? shuffle(others).slice(0, 1) : level === 2 ? others : [...others, 45, 135, 225, 315],
    ask: `Najděte všechny šipky ${word}.`,
    name: a => "Šipka " + (ARROWS.find(x => x[0] === a) || [0, "šikmo"])[1],
    draw: a => {
      const n = el("div", { className: "sign arrow" });
      n.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M12 50H84M54 20l32 30-32 30"/></svg>';
      n.firstChild.style.transform = `rotate(${a}deg)`;
      return n;
    } };
}

function fieldGame(game) {
  const FIELDS = 3;
  function round(i) {
    if (i >= FIELDS) return finish(game);
    const level = levelOf(game);
    const task = fieldTask(game, level);
    const tall = state.left || window.matchMedia("(orientation: portrait)").matches;
    const [a, b, count] = FIELD[level];
    const cols = tall ? b : a, size = a * b;

    // Hledané znaky jsou vždy v levé i pravé polovině pole.
    const places = shuffle([...Array(size).keys()]);
    const isLeft = p => p % cols < cols / 2;
    const leftSide = places.filter(isLeft), rightSide = places.filter(p => !isLeft(p));
    const half = Math.floor(count / 2);
    const hits = new Set([...leftSide.slice(0, half), ...rightSide.slice(0, count - half)]);

    const ask = () => say(task.ask);
    const top = bar(ask, 0, count);
    const grid = el("div", { className: `field l${level}` });
    grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    const left = new Set();
    let errors = 0;

    for (let p = 0; p < size; p++) {
      const hit = hits.has(p);
      const sign = hit ? task.target : task.others[Math.floor(Math.random() * task.others.length)];
      const cell = button(task.name(sign), () => {
        if (cell.classList.contains("ok") || cell.classList.contains("no")) return;
        if (!hit) { errors++; cell.classList.add("no"); return; }
        cell.classList.remove("hint");
        cell.classList.add("ok");
        left.delete(cell);
        top.querySelectorAll(".dots i")[count - left.size - 1].classList.add("on");
        if (left.size) return;
        logDone(game);
        if (errors <= 1) setLevel(game, 1);
        else if (errors >= 5) setLevel(game, -1);
        say("Výborně, máte všechny.");
        later(() => round(i + 1), 3000);
      }, "", task.draw(sign));
      if (hit) left.add(cell);
      grid.append(cell);
    }

    const help = button("", () => {            // orámuje jeden znak, který ještě chybí
      if (!left.size || grid.querySelector(".hint")) return;
      errors++;
      [...left][0].classList.add("hint");
    }, "", icon("help"), "Pomoc");
    top.insertBefore(help, top.lastChild);
    // Pruh se zadáním: věta a vedle ní velký hledaný znak. Klepnutí zadání zopakuje.
    const banner = button("", ask, "task",
      el("span", { className: "task-text", textContent: task.ask.replace(".", "") }),
      el("div", { className: "model" }, task.draw(task.target)));
    show(top, banner, grid);
    ask();
  }
  round(0);
}

/* ---------- Tah prstem, společný pro Obrazce a Barvy ---------- */

// under(piece) najde místo pod kostičkou, drop(piece, místo) ji zkusí položit.
// Vrací funkci, která řekne, jestli poslední dotyk byl tah (a ne klepnutí).
function makeDraggable(piece, under, drop, start) {
  const b = piece.b;
  let id = null, x0 = 0, y0 = 0, moved = false, over = null;
  const mark = s => {
    if (over === s) return;
    if (over) over.b.classList.remove("over");
    over = s;
    if (over) over.b.classList.add("over");
  };
  const stop = () => { id = null; mark(null); b.classList.remove("drag"); b.style.transform = ""; };
  b.addEventListener("pointerdown", e => {
    if (id !== null || piece.done || e.button > 0) return;
    id = e.pointerId; x0 = e.clientX; y0 = e.clientY; moved = false;
    b.setPointerCapture(id);
  });
  b.addEventListener("pointermove", e => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (!moved && Math.hypot(dx, dy) < 12) return;    // drobný třes není tah
    if (!moved) { moved = true; start(); b.classList.add("drag"); }
    b.style.transform = `translate(${dx}px, ${dy}px)`;
    mark(under(piece));
  });
  b.addEventListener("pointerup", e => {
    if (e.pointerId !== id) return;
    const place = moved ? under(piece) : null;
    stop();                                           // co nepatří na místo, se samo vrátí
    if (place) drop(piece, place);
  });
  b.addEventListener("pointercancel", e => { if (e.pointerId === id) stop(); });
  return () => moved;
}

/* ---------- Obrazce: skládání z kostiček tahem (nebo dvěma klepnutími) ---------- */

// Nový obrazec přidáš jako další řádek: [název, tvar v poli 100 × 100].
// Tvar nemá sahat až ke krajům pole, podle odstupu se pozná, kam kostička patří.
const SHAPES = [
  ["kruh", "M50 5a45 45 0 1 1 0 90a45 45 0 1 1 0-90z"],
  ["čtverec", "M10 10H90V90H10z"],
  ["trojúhelník", "M50 5L96 95H4z"],
  ["kosočtverec", "M50 4L96 50L50 96L4 50z"],
  ["šestiúhelník", "M27 10H73L96 50L73 90H27L4 50z"]
];

function shapePart(d, view) {
  const n = el("div", { className: "part" });
  n.innerHTML = `<svg viewBox="${view}" aria-hidden="true"><path d="${d}"/></svg>`;
  return n;
}

// Rozřeže obrazec mřížkou n × n. "map" říká, která místa kostičky jsou vyplněná.
function cutShape(d, n) {
  const path = new Path2D(d), ctx = document.createElement("canvas").getContext("2d");
  const size = 100 / n, parts = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const map = [];
    for (let i = 0; i < 144; i++) {
      map.push(ctx.isPointInPath(path, (c + (i % 12 + 0.5) / 12) * size, (r + (Math.floor(i / 12) + 0.5) / 12) * size));
    }
    parts.push({ map, r, c, view: `${c * size} ${r * size} ${size} ${size}`, empty: map.filter(Boolean).length < 4 });
  }
  return parts;
}
// Kostičky, které jsou okem k nerozeznání, se smějí zaměnit.
const sameParts = (a, b) => a.map.filter((v, i) => v !== b.map[i]).length <= 6;

function gamePuzzle() {
  const shapes = shuffle(SHAPES).slice(0, 3);

  function round(i) {
    if (i >= shapes.length) return finish("puzzle");
    const level = levelOf("puzzle");
    const [name, d] = shapes[i];
    const n = level === 3 ? 3 : 2;
    const parts = cutShape(d, n);
    const total = parts.filter(p => !p.empty).length;
    const ask = () => say(`Složte ${name}. Přesuňte kostičky na místa.`);
    const top = bar(ask, 0, total);
    const board = el("div", { className: "board" });
    const tray = el("div", { className: "tray" });
    let slots = [], pieces = [], selected = null, placed = 0, errors = 0;

    // Na lehké úrovni v mřížce slabě prosvítá celý obrazec.
    if (level === 1) {
      const ghost = shapePart(d, "0 0 100 100");
      ghost.classList.add("ghost");
      board.append(ghost);
    }

    function select(piece) {
      if (selected) selected.b.classList.remove("sel");
      selected = piece;
      if (piece) piece.b.classList.add("sel");
    }
    function clearHint() {
      [...slots, ...pieces].forEach(x => x.b.classList.remove("hint"));
    }
    function tryPlace(piece, slot) {
      if (piece.done || slot.done) return false;
      if (!sameParts(piece.part, slot.part)) {
        errors++;
        slot.b.classList.add("bad");
        setTimeout(() => slot.b.classList.remove("bad"), 900);
        return false;
      }
      piece.done = slot.done = true;
      piece.b.classList.add("gone");
      slot.b.append(shapePart(d, slot.part.view));
      slot.b.classList.add("full");
      clearHint();
      select(null);
      top.querySelectorAll(".dots i")[placed].classList.add("on");
      placed++;
      if (placed === total) {
        board.classList.add("done");
        logDone("puzzle");
        if (errors <= 1) setLevel("puzzle", 1);
        else if (errors >= 5) setLevel("puzzle", -1);
        say(`Výborně, to je ${name}.`);
        later(() => round(i + 1), 3500);
      }
      return true;
    }

    for (const part of parts) {
      const slot = { part, done: part.empty };
      slot.b = button(`Místo: řádek ${part.r + 1}, sloupec ${part.c + 1}`, () => {
        if (selected) tryPlace(selected, slot);
      }, "slot");
      if (part.empty) slot.b.append(shapePart(d, part.view));
      slots.push(slot);
      board.append(slot.b);
    }

    // Místo, nad kterým je střed přetahované kostičky (stačí přibližně).
    function slotUnder(piece) {
      const p = piece.b.getBoundingClientRect();
      const x = p.left + p.width / 2, y = p.top + p.height / 2;
      let best = null, dist = p.width * 0.7;
      for (const s of slots) {
        if (s.done) continue;
        const q = s.b.getBoundingClientRect();
        const far = Math.hypot(q.left + q.width / 2 - x, q.top + q.height / 2 - y);
        if (far < dist) { best = s; dist = far; }
      }
      return best;
    }
    for (const part of shuffle(parts.filter(p => !p.empty))) {
      const piece = { part, done: false };
      let wasMoved = () => false;
      piece.b = button(`Kostička ${pieces.length + 1}`, () => {
        if (!wasMoved() && !piece.done) select(piece);
      }, "piece", shapePart(d, part.view));
      wasMoved = makeDraggable(piece, slotUnder, tryPlace, () => select(null));
      pieces.push(piece);
      tray.append(piece.b);
    }

    const help = button("", () => {                  // ukáže jednu kostičku a její místo
      const piece = selected || pieces.find(p => !p.done);
      if (!piece || piece.done || board.querySelector(".hint")) return;
      errors++;
      piece.b.classList.add("hint");
      slots.find(s => !s.done && sameParts(s.part, piece.part)).b.classList.add("hint");
    }, "", icon("help"), "Pomoc");
    top.insertBefore(help, top.lastChild);

    const model = el("div", { className: "model shape" }, shapePart(d, "0 0 100 100"));
    const banner = button("", ask, "task",
      el("span", { className: "task-text", textContent: `Složte ${name}` }), model);
    const area = el("div", { className: `puzzle n${n}` }, tray, board);
    show(top, banner, area);
    ask();
  }
  round(0);
}

/* ---------- Barvy: třídění kuliček do misek tahem (nebo dvěma klepnutími) ---------- */

const COLORS = {
  "červená": "#c8322b", "modrá": "#1f62b0", "žlutá": "#f2c61c", "zelená": "#3f8f3a", "oranžová": "#ee7a1b",
  "růžová": "#ee8fb5", "fialová": "#7a3f98", "černá": "#2b2b2b", "hnědá": "#7a4a25",
  "světle modrá": "#8cc3ee", "světle zelená": "#a9d57f"
};
// Misky pro každou úroveň. Na třetí jsou barvy podobné. Červená a zelená nejsou nikdy spolu, lidé si je často pletou.
const COLOR_SETS = {
  1: [["červená", "modrá", "žlutá"], ["zelená", "modrá", "žlutá"], ["oranžová", "modrá", "černá"], ["růžová", "žlutá", "modrá"]],
  2: [["červená", "modrá", "žlutá", "černá"], ["zelená", "modrá", "žlutá", "růžová"], ["oranžová", "modrá", "růžová", "černá"], ["zelená", "žlutá", "fialová", "černá"]],
  3: [["červená", "oranžová", "žlutá", "růžová"], ["modrá", "světle modrá", "fialová", "růžová"], ["zelená", "světle zelená", "modrá", "světle modrá"], ["hnědá", "oranžová", "žlutá", "červená"]]
};

function gameColors() {
  const ROUNDS_COLORS = 3, used = [];

  function round(i) {
    if (i >= ROUNDS_COLORS) return finish("colors");
    const level = levelOf("colors");
    const set = shuffle(COLOR_SETS[level].filter(s => !used.includes(s)))[0];
    used.push(set);
    const names = shuffle(set);
    // Dvě kuličky od každé barvy, na třetí úrovni dvě barvy po třech.
    const list = names.flatMap((c, k) => Array(level === 3 && k < 2 ? 3 : 2).fill(c));
    const total = list.length;
    const ask = () => say("Roztřiďte kuličky podle barvy.");
    const top = bar(ask, 0, total);
    const tray = el("div", { className: "balls" });
    const row = el("div", { className: "bowls" });
    const balls = [];
    let selected = null, placed = 0, errors = 0;

    function select(ball) {
      if (selected) selected.b.classList.remove("sel");
      selected = ball;
      if (ball) ball.b.classList.add("sel");
    }
    function tryPlace(ball, bowl) {
      if (ball.done) return;
      if (ball.color !== bowl.color) {
        errors++;
        bowl.b.classList.add("bad");
        setTimeout(() => bowl.b.classList.remove("bad"), 900);
        return;
      }
      ball.done = true;
      ball.b.classList.add("gone");
      const copy = el("span", { className: "ball" });
      copy.style.background = COLORS[ball.color];
      bowl.b.append(copy);
      [...balls, ...bowls].forEach(x => x.b.classList.remove("hint"));
      select(null);
      top.querySelectorAll(".dots i")[placed].classList.add("on");
      placed++;
      if (balls.every(x => x.done || x.color !== bowl.color)) bowl.b.classList.add("full");
      if (placed < total) return say(ball.color);
      logDone("colors");
      if (errors <= 1) setLevel("colors", 1);
      else if (errors >= 5) setLevel("colors", -1);
      say("Výborně, máte roztříděno.");
      later(() => round(i + 1), 3500);
    }

    const bowls = names.map(color => {
      const bowl = { color };
      bowl.b = button(`Miska: ${color}`, () => { if (selected) tryPlace(selected, bowl); }, "bowl");
      bowl.b.style.borderColor = COLORS[color];
      row.append(bowl.b);
      return bowl;
    });

    // Miska pod středem kuličky. Stačí i kousek vedle.
    function bowlUnder(ball) {
      const p = ball.b.getBoundingClientRect();
      const x = p.left + p.width / 2, y = p.top + p.height / 2;
      let best = null, dist = p.width * 0.5;
      for (const bowl of bowls) {
        const q = bowl.b.getBoundingClientRect();
        const far = Math.hypot(Math.max(q.left - x, 0, x - q.right), Math.max(q.top - y, 0, y - q.bottom));
        if (far < dist) { best = bowl; dist = far; }
      }
      return best;
    }

    for (const color of shuffle(list)) {
      const ball = { color, done: false };
      let wasMoved = () => false;
      ball.b = button(`Kulička: ${color}`, () => {
        if (!wasMoved() && !ball.done) select(ball);
      }, "ball");
      ball.b.style.background = COLORS[color];
      wasMoved = makeDraggable(ball, bowlUnder, tryPlace, () => select(null));
      balls.push(ball);
      tray.append(ball.b);
    }

    const help = button("", () => {                  // ukáže jednu kuličku a její misku
      const ball = selected || balls.find(x => !x.done);
      if (!ball || ball.done || row.querySelector(".hint")) return;
      errors++;
      ball.b.classList.add("hint");
      bowls.find(x => x.color === ball.color).b.classList.add("hint");
    }, "", icon("help"), "Pomoc");
    top.insertBefore(help, top.lastChild);

    const banner = button("", ask, "task",
      el("span", { className: "task-text", textContent: "Roztřiďte kuličky podle barvy" }));
    show(top, banner, row, tray);
    ask();
  }
  round(0);
}

/* ---------- Řekni: pojmenování s nápovědou, nic se nehodnotí ---------- */

function gameSpeak() {
  const targets = shuffle(WORDS).slice(0, ROUNDS);
  function round(i) {
    if (i >= targets.length) return finish("speak");
    const t = targets[i];
    const ask = () => say("Co je na obrázku?");
    const word = el("div", { className: "word" });
    show(
      bar(ask, i, targets.length),
      el("div", { className: "big" }, pic(t.pic), word),
      el("div", { className: "actions" },
        button("", () => say(`${t.cue}…`), "", icon("help"), "Pomoc"),
        button("", () => { word.textContent = t.word; say(t.word); }, "", icon("sound"), "Slovo"),
        button("", () => { logDone("speak"); round(i + 1); }, "next", icon("right"), "Dál"))
    );
    ask();
  }
  round(0);
}

/* ---------- Pro pomocníka ---------- */

function helper() {
  const select = (value, options, onpick) => {
    const s = el("select", { onchange: () => { onpick(Number(s.value)); save(); } });
    for (const [v, text] of options) s.append(el("option", { value: v, textContent: text, selected: v === value }));
    return s;
  };
  const left = el("input", { type: "checkbox", checked: state.left });
  left.onchange = () => { state.left = left.checked; save(); document.body.classList.toggle("left", state.left); };

  const table = el("table", {}, el("tr", {}, el("th", { textContent: "Den" }),
    ...ACTIVE.map(g => el("th", { textContent: GAMES[g].name }))));
  const days = Object.keys(state.log).sort().reverse().slice(0, 7);
  for (const d of days) {
    table.append(el("tr", {}, el("td", { textContent: d.split("-").reverse().map(Number).join(". ") }),
      ...ACTIVE.map(g => el("td", { textContent: state.log[d][g] || 0 }))));
  }

  const file = el("input", { type: "file", accept: "application/json,.json", hidden: true });
  file.onchange = async () => {
    if (!file.files[0]) return;
    try {
      const data = JSON.parse(await file.files[0].text());
      if (!data || typeof data.log !== "object") throw new Error("neplatná záloha");
      if (!confirm("Nahradit současné výsledky zálohou?")) return;
      state = cleanState(data);
      save();
      helper();
    } catch { alert("Tento soubor není platná záloha."); }
  };
  const backup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: "application/json" }));
    el("a", { href: url, download: `cviceni-zaloha-${today()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const section = (title, ...kids) => el("section", {}, el("h2", { textContent: title }), ...kids);
  const p = text => el("p", { textContent: text });

  document.body.classList.toggle("left", state.left);
  show(
    el("div", { className: "bar" }, button("", home, "", icon("home"), "Domů"), el("h1", { textContent: "Pro pomocníka" })),
    el("div", { className: "help" },
      section("Nastavení",
        el("label", {}, "Rychlost hlasu", select(state.rate, [[0.6, "Pomalá"], [0.8, "Střední"], [1, "Běžná"]], v => { state.rate = v; })),
        el("label", {}, "Nejvyšší obtížnost", select(state.max, [[1, "Lehká"], [2, "Střední"], [3, "Těžší"]], v => { state.max = v; })),
        el("label", {}, "Vše zobrazit v levé části obrazovky", left),
        button("", () => say("Dobrý den. Takto zní hlas aplikace."), "small", icon("sound"), " Vyzkoušet hlas"),
        voiceMissing() ? el("p", { className: "note", textContent: "Český hlas nebyl nalezen. Doinstalujte ho v nastavení tabletu, v části pro převod textu na řeč." }) : ""),
      section("Splněné úlohy", days.length ? table : p("Zatím tu nic není.")),
      section("Záloha",
        p("Výsledky jsou uložené jen v tomto zařízení."),
        el("div", { className: "row" }, button("", backup, "small", "Uložit zálohu"), button("", () => file.click(), "small", "Obnovit ze zálohy")), file),
      section("Jak cvičit",
        p("Tablet dejte do stojánku a cvičte vsedě. Stačí 5 až 10 minut, při únavě skončete dřív."),
        GAMES.speak.on ? p("U cvičení Řekni dejte na odpověď dost času. Slovo nemusí zaznít přesně. Tlačítko Pomoc řekne větu, kterou slovo dokončí.") : "",
        p("Aplikace nenahrazuje logopedii ani rehabilitaci. Při náhlé silné bolesti hlavy, zhoršení řeči, nové slabosti nebo křečích volejte 155."))
    )
  );
}

home();
if (synth && synth.addEventListener) {
  synth.addEventListener("voiceschanged", () => { if (app.querySelector(".home")) { const speaking = synth.speaking; if (!speaking) home(); } });
}
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => { /* bez režimu offline */ });
}

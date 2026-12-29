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
  letters: { on: true,  icon: "🔤", name: "Písmena",    start: () => fieldGame("letters") },
  arrows:  { on: true,  icon: "➡️", name: "Šipky",      start: () => fieldGame("arrows") }
};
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

function today() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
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
const pic = p => el("div", { className: "pic", textContent: p });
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
    button("Domů", home, "", "🏠"),
    button("Zopakovat zadání", repeat, "say", "🔊"),
    dots);
}

/* ---------- Úvod a konec ---------- */

function home() {
  if (synth) synth.cancel();
  document.body.classList.toggle("left", state.left);
  const grid = el("div", { className: ACTIVE.length <= 2 ? "home few" : "home" });
  for (const g of ACTIVE.map(k => GAMES[k])) {
    grid.append(button("", () => g.start(), "", pic(g.icon), g.name));
  }
  const nodes = [grid];
  if (voiceMissing()) nodes.push(el("div", { className: "note", textContent: "V zařízení chybí český hlas. Nastavení najdete v části Pro pomocníka." }));
  nodes.push(button("", helper, "small", "⚙️ Pro pomocníka"));
  show(...nodes);
}

function finish(game) {
  show(
    el("div", { className: "big" }, pic("🌿"), el("h1", { textContent: "Hotovo" })),
    el("div", { className: "actions two" },
      button("", home, "next", el("span", { textContent: "🏠" }), "Konec"),
      button("", () => GAMES[game].start(), "", el("span", { textContent: "🔁" }), "Znovu"))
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
    const grid = el("div", { className: "field" });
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

    const help = button("Pomoc", () => {            // orámuje jeden znak, který ještě chybí
      if (!left.size || grid.querySelector(".hint")) return;
      errors++;
      [...left][0].classList.add("hint");
    }, "", "💡");
    top.insertBefore(help, top.lastChild);
    const model = el("div", { className: "model" }, task.draw(task.target));
    top.append(model);
    show(top, grid);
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
        button("", () => say(`${t.cue}…`), "", el("span", { textContent: "💡" }), "Pomoc"),
        button("", () => { word.textContent = t.word; say(t.word); }, "", el("span", { textContent: "🔊" }), "Slovo"),
        button("", () => { logDone("speak"); round(i + 1); }, "next", el("span", { textContent: "➡️" }), "Dál"))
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
    el("div", { className: "bar" }, button("Domů", home, "", "🏠"), el("h1", { textContent: "Pro pomocníka" })),
    el("div", { className: "help" },
      section("Nastavení",
        el("label", {}, "Rychlost hlasu", select(state.rate, [[0.6, "Pomalá"], [0.8, "Střední"], [1, "Běžná"]], v => { state.rate = v; })),
        el("label", {}, "Nejvyšší obtížnost", select(state.max, [[1, "Lehká"], [2, "Střední"], [3, "Těžší"]], v => { state.max = v; })),
        el("label", {}, "Vše zobrazit v levé části obrazovky", left),
        button("", () => say("Dobrý den. Takto zní hlas aplikace."), "small", "🔊 Vyzkoušet hlas"),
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

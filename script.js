// Mini-Skillbaum: liest die Themen und den Lernstand, ändert nichts.
const net = document.getElementById("net"), info = document.getElementById("info");
const COL = { B: "#8a6a4f", A: "#00829a", S: "#c4127f", L: "#5b3f9e" };
const ANG = { A: 0, S: 2.094, L: 4.189 };
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
let nodes = [], byId = {}, sel = null, yaw = .7, drag = null, hover = false;

const load = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };

function layout(themen) {
  const max = Math.max(1, ...themen.map(t => t.stufe)), groups = {};
  themen.forEach(t => (groups[t.bereich + t.stufe] ||= []).push(t));
  Object.values(groups).forEach(list => list.forEach((t, i) => {
    const c = list.length, o = i - (c - 1) / 2, y = t.stufe * 416 / max - 208;
    if (t.bereich === "B") { t.p = [0, y, o * 95]; return; }
    const r = 60 + t.stufe / max * 110 + (c - 1) * 18;
    const a = ANG[t.bereich] + (c > 1 ? o * Math.min(1.6, (c - 1) * .42) / (c - 1) : 0);
    t.p = [r * Math.cos(a), y, r * Math.sin(a)];
  }));
}

function draw() {
  const dpr = devicePixelRatio || 1, w = net.clientWidth, h = net.clientHeight, x = net.getContext("2d");
  if (net.width !== Math.round(w * dpr)) { net.width = Math.round(w * dpr); net.height = Math.round(h * dpr); }
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, w, h);
  const scale = Math.min(w, h) / 500;
  nodes.forEach(n => {
    const [px, py, pz] = n.p;
    const x1 = px * Math.cos(yaw) - pz * Math.sin(yaw), z = px * Math.sin(yaw) + pz * Math.cos(yaw);
    const f = 1000 / (1000 + z) * scale;
    n.sx = w / 2 + x1 * f; n.sy = h / 2 - py * f; n.z = z;
  });
  nodes.forEach(n => (n.baut_auf || []).forEach(id => {
    const m = byId[id], on = sel && (sel === n || sel === m);
    x.strokeStyle = on ? COL[n.bereich] : "rgba(74,47,27,.28)";
    x.lineWidth = on ? 2 : 1;
    x.beginPath(); x.moveTo(m.sx, m.sy); x.lineTo(n.sx, n.sy); x.stroke();
  }));
  [...nodes].sort((a, b) => b.z - a.z).forEach(n => {
    const r = n === sel ? 9 : 6;
    x.fillStyle = n.done ? COL[n.bereich] : "#fdfaf0";
    x.strokeStyle = COL[n.bereich];
    x.lineWidth = 2;
    x.fillRect(n.sx - r, n.sy - r, 2 * r, 2 * r);
    x.strokeRect(n.sx - r, n.sy - r, 2 * r, 2 * r);
  });
}

function loop() {
  if (!drag && !hover && !sel && !still) yaw += .004;
  draw();
  requestAnimationFrame(loop);
}

net.addEventListener("pointerdown", e => { drag = { x: e.clientX, yaw, moved: false }; });
net.addEventListener("pointermove", e => {
  hover = e.pointerType === "mouse";
  if (!drag) return;
  const dx = e.clientX - drag.x;
  if (Math.abs(dx) > 5) drag.moved = true;
  yaw = drag.yaw + dx * .01;
});
net.addEventListener("pointerup", e => {
  if (drag && !drag.moved) {
    const box = net.getBoundingClientRect(), mx = e.clientX - box.left, my = e.clientY - box.top;
    sel = nodes.find(n => Math.hypot(n.sx - mx, n.sy - my) < 16) || null;
    if (sel) {
      const before = (sel.baut_auf || []).map(id => byId[id].kurz || byId[id].name).join(", ");
      info.textContent = sel.name + (before ? ". Vorher: " + before : ". Hier geht es los.");
    } else info.textContent = "Dreh das Netz und tippe auf einen Punkt.";
  }
  drag = null;
});
["pointerleave", "pointercancel"].forEach(t => net.addEventListener(t, () => { drag = null; hover = false; }));

fetch("/mathethemen/themen.json")
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(data => {
    nodes = data.themen;
    byId = Object.fromEntries(nodes.map(n => [n.id, n]));
    layout(nodes);
    const lv = load("mathe-abi-hh-v2"), ga = load("mathe-abi-hh-prefs").ga;
    let sure = 0, total = 0;
    nodes.forEach(n => {
      let d = 0, t = 0;
      n.kompetenzen.forEach((k, i) => {
        if (ga && (n.nur_eA || k.eA)) return;
        t++; if (lv[n.id + "." + i] === 3) d++;
      });
      n.done = t > 0 && d === t;
      sure += d; total += t;
    });
    if (sure) info.textContent = `Du bist bei ${sure} von ${total} Kompetenzen sicher. Tippe auf einen Punkt.`;
    document.getElementById("fallback").setAttribute("hidden", "");
    net.hidden = false;
    loop();
  })
  .catch(() => { info.textContent = ""; }); // ohne Server bleibt die einfache Grafik stehen

// Galtonbrett: 6 Nagelreihen, 7 Fächer
(() => {
  const c = document.getElementById("galton"), x = c.getContext("2d"), btn = document.getElementById("drop");
  const bins = Array(7).fill(0), ROWS = 6, DX = 30;
  let balls = [], total = 0;
  function draw() {
    x.clearRect(0, 0, 240, 220);
    x.fillStyle = "#4a2f1b";
    for (let r = 0; r < ROWS; r++)
      for (let i = 0; i <= r; i++) x.fillRect(118 + (i - r / 2) * DX, 20 + r * 18, 4, 4);
    const max = Math.max(10, ...bins);
    x.fillStyle = "#c4127f";
    bins.forEach((n, i) => x.fillRect(120 + (i - 3) * DX - 11, 218 - n / max * 80, 22, n / max * 80 + 2));
    x.fillStyle = "#00829a";
    balls.forEach(b => {
      if (b.t < 0) return;
      const r = Math.min(ROWS, Math.floor(b.t)), right = b.path.slice(0, r).reduce((s, v) => s + v, 0);
      x.fillRect(116 + (right - r / 2) * DX, 8 + r * 18, 8, 8);
    });
  }
  function step() {
    balls.forEach(b => b.t += .15);
    balls = balls.filter(b => {
      if (b.t < ROWS + 1) return true;
      bins[b.path.reduce((s, v) => s + v, 0)]++; total++;
      return false;
    });
    draw();
    if (balls.length) return requestAnimationFrame(step);
    btn.disabled = false;
    document.getElementById("balls").textContent = `${total} Kugeln, davon ${bins[3]} in der Mitte.`;
  }
  btn.addEventListener("click", () => {
    btn.disabled = true;
    balls = Array.from({ length: 20 }, (_, i) => ({ t: -i * .5, path: Array.from({ length: ROWS }, () => Math.random() < .5 ? 0 : 1) }));
    step();
  });
  draw();
})();

// Monty Hall: wählen, eine Niete wird geöffnet, bleiben oder wechseln
(() => {
  const doors = [...document.querySelectorAll(".doors button")];
  const text = document.getElementById("monty"), again = document.getElementById("again"), score = document.getElementById("score");
  const stats = { wechseln: [0, 0], bleiben: [0, 0] };
  const any = list => list[Math.floor(Math.random() * list.length)];
  let car, first, opened;
  function reset() {
    car = any([0, 1, 2]); first = opened = null; again.style.visibility = "hidden";
    score.scrollTop = 0;
    doors.forEach((d, i) => { d.textContent = i + 1; d.className = ""; d.disabled = false; });
    text.textContent = "Hinter einer Tür ist ein Gewinn. Wähle eine.";
  }
  doors.forEach((door, i) => door.addEventListener("click", () => {
    if (first === null) {
      first = i;
      opened = any([0, 1, 2].filter(n => n !== i && n !== car));
      door.className = "pick";
      doors[opened].textContent = "Niete"; doors[opened].className = "open"; doors[opened].disabled = true;
      text.textContent = `Tür ${opened + 1} ist eine Niete. Tippe auf deine Tür, um zu bleiben, oder auf die andere, um zu wechseln.`;
      return;
    }
    const s = stats[i === first ? "bleiben" : "wechseln"], won = i === car;
    s[1]++; if (won) s[0]++;
    doors.forEach((d, n) => { d.disabled = true; d.textContent = n === car ? "Gewinn" : "Niete"; d.className = n === i ? "pick" : "open"; });
    text.textContent = won ? "Gewonnen!" : "Leider eine Niete.";
    score.textContent = `Gewonnen beim Wechseln: ${stats.wechseln[0]} von ${stats.wechseln[1]}, beim Bleiben: ${stats.bleiben[0]} von ${stats.bleiben[1]}`;
    again.style.visibility = "visible";
  }));
  again.addEventListener("click", reset);
  reset();
})();

// Bauchgefühl-Fragen: [Frage, richtige Antwort, falsche Antwort, Auflösung]
(() => {
  const FRAGEN = [
    ["23 Leute in einem Raum: Haben eher zwei am selben Tag Geburtstag oder nicht?", "Eher ja", "Eher nicht", "Rund 51 %. Es gibt 253 mögliche Paare, und jedes ist eine Chance."],
    ["Du faltest 0,1 mm dickes Papier 42-mal (in Gedanken). Wie hoch wird der Stapel?", "Weiter als bis zum Mond", "So hoch wie ein Hochhaus", "Etwa 440 000 km. Jedes Falten verdoppelt die Dicke."],
    ["Ist 0,999… (unendlich viele Neunen) kleiner als 1?", "Nein, genau 1", "Ja, ein winziges bisschen", "1/3 = 0,333… und mal 3 ergibt 0,999… = 1."],
    ["Ein Seil liegt straff um den Äquator. Du verlängerst es um 1 m und hebst es überall gleich an. Passt eine Katze drunter?", "Ja", "Nein, nie", "Der Abstand wird 1 m / 2π, also rund 16 cm. Die Erdgröße ist egal."],
    ["Du mischst 52 Karten gründlich. Gab es diese Reihenfolge schon einmal?", "Fast sicher nie", "Bestimmt irgendwann", "Es gibt 52! Reihenfolgen, ungefähr 8 · 10⁶⁷."],
    ["1 von 1000 ist krank. Ein Test erkennt Kranke und Gesunde zu je 99 %. Dein Test ist positiv. Wie wahrscheinlich bist du krank?", "Rund 9 %", "99 %", "Unter 1000 Leuten ist etwa 1 krank, aber rund 10 Gesunde werden auch positiv getestet."],
    ["Eine faire Münze zeigte 10-mal Kopf. Was ist jetzt wahrscheinlicher?", "Beides gleich", "Zahl ist überfällig", "Die Münze hat kein Gedächtnis. Es bleibt bei 50 %."],
    ["Drei Türen, ein Gewinn. Der Moderator öffnet eine Niete. Solltest du wechseln?", "Ja, wechseln", "Ist egal", "Wechseln gewinnt in 2 von 3 Fällen. Auf der Seite kannst du es testen."],
    ["1 + 1/2 + 1/3 + 1/4 + … Wird die Summe irgendwann größer als 100?", "Ja", "Nein, nie", "Sie wächst unendlich, nur extrem langsam."],
    ["Was ist mehr wert?", "1 Cent, 30 Tage lang täglich verdoppelt", "1 Million Euro sofort", "Am 30. Tag liegen allein über 5 Millionen Euro drauf."],
    ["Wo bekommst du mehr Pizza?", "Eine mit 40 cm", "Zwei mit 28 cm", "Etwa 1257 cm² gegen 1232 cm². Die Fläche wächst mit dem Quadrat."],
    ["Erst 50 % Rabatt, dann 50 % Aufschlag. Gilt wieder der alte Preis?", "Nein", "Ja", "Aus 100 € werden 50 € und dann 75 €."],
    ["Hin mit 30 km/h, dieselbe Strecke zurück mit 60 km/h. Dein Durchschnitt?", "40 km/h", "45 km/h", "Für den langsamen Weg brauchst du doppelt so lange, er zählt also stärker."],
    ["Kann ein Körper ein endliches Volumen, aber eine unendliche Oberfläche haben?", "Ja", "Unmöglich", "Gabriels Horn: Man dreht y = 1/x ab x = 1 um die x-Achse."],
    ["Wovon gibt es mehr: natürliche Zahlen oder gerade Zahlen?", "Gleich viele", "Doppelt so viele natürliche", "Jeder Zahl n lässt sich genau eine gerade Zahl 2n zuordnen."],
    ["10 kg Melone bestehen zu 99 % aus Wasser. Sie trocknet auf 98 %. Was wiegt sie jetzt?", "5 kg", "9,9 kg", "Die 100 g Trockenmasse sind nun 2 % vom Ganzen."],
    ["Lotto 6 aus 49: Welche Tippreihe wird eher gezogen?", "Beide gleich", "3, 11, 19, 27, 38, 44 vor 1, 2, 3, 4, 5, 6", "Jede Reihe hat die Chance 1 zu 13 983 816."]
  ];
  const q = document.getElementById("q"), opts = document.getElementById("opts"),
        why = document.getElementById("why");
  const pop = document.getElementById("pop");
  // Nur einmal pro Sitzung
  try { if (sessionStorage.getItem("frage-gesehen")) return; } catch (e) {}
  function show() {
    const [frage, ja, nein, text] = FRAGEN[Math.floor(Math.random() * FRAGEN.length)];
    q.textContent = frage;
    why.textContent = "Was sagt dein Bauch?";
    const list = [ja, nein];
    if (Math.random() < .5) list.reverse();
    opts.replaceChildren(...list.map(a => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = a;
      b.onclick = () => {
        [...opts.children].forEach(o => { o.disabled = true; o.className = o.textContent === ja ? "right" : "wrong"; });
        why.textContent = (a === ja ? "Richtig! " : "Reingefallen! ") + text;
      };
      return b;
    }));
  }
  document.getElementById("close").onclick = () => pop.close();
  show();
  pop.showModal();
  try { sessionStorage.setItem("frage-gesehen", "1"); } catch (e) {}
})();

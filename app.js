// Winterreise: App-Logik (Acht Tuerchen, 24. bis 31.12.)
{
const C = window.TUER;
const $ = id => document.getElementById(id);
const P = new URLSearchParams(location.search);
// Vorschau ohne Server: ?demo=jojo oder ?demo=gerrit, dazu z. B. &jetzt=2026-12-26T09:00
const DEMO = P.get("demo");
const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const WT = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const WK = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const nrOf = tag => Number(tag.slice(8, 10));
const dateOf = tag => { const [y, m, d] = tag.split("-").map(Number); return new Date(y, m - 1, d); };
const langDatum = tag => { const d = dateOf(tag); return WT[d.getDay()] + ", " + d.getDate() + ". " + MONATE[d.getMonth()]; };
const kurzDatum = tag => { const d = dateOf(tag); return WK[d.getDay()] + ", " + d.getDate() + "." + (d.getMonth() + 1) + "."; };
const uhr = ms => new Date(ms).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
const tagUhr = ms => new Date(ms).toLocaleString("de-DE", { weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

const S = { code: null, wer: null, tuer: [], offset: 0, fotos: {}, view: null, geladen: false };
const jetzt = () => Date.now() + S.offset;
let db = null;

function toast(t) { const el = $("toast"); el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, 2800); }
function deutsch(err) {
  const m = String(err?.message || err || "");
  if (/fetch|network|load failed/i.test(m)) return "Keine Verbindung. Bitte gleich noch einmal versuchen.";
  return m.length < 120 && m ? m : "Das hat nicht geklappt. Bitte noch einmal versuchen.";
}
function screen(name) { $("screen-code").hidden = name !== "code"; $("screen-app").hidden = name !== "app"; }

/* ---------- Code ---------- */
function codeAusLink() {
  const h = new URLSearchParams(location.hash.slice(1)).get("k");
  if (h) { try { localStorage.setItem("tuer-code", h); } catch {} return h; }
  try { return localStorage.getItem("tuer-code"); } catch { return null; }
}
$("code-form").onsubmit = e => {
  e.preventDefault();
  const c = $("code").value.trim().toLowerCase().replace(/\s+/g, "");
  if (!c) return;
  try { localStorage.setItem("tuer-code", c); } catch {}
  S.code = c; laden();
};

/* ---------- Welche Tuerchen hat dieses Geraet schon aufgemacht ---------- */
function aufSet() { try { return new Set(JSON.parse(localStorage.getItem("tuer-auf-" + S.wer) || "[]")); } catch { return new Set(); } }
function aufMerken(tag) { const s = aufSet(); s.add(tag); try { localStorage.setItem("tuer-auf-" + S.wer, JSON.stringify([...s])); } catch {} }

/* ---------- Daten ---------- */
async function laden() {
  $("msg").hidden = true;
  if (DEMO) return demoLaden();
  try {
    const { data, error } = await db.rpc("tuer_liste", { p_code: S.code });
    if (error) throw error;
    S.offset = new Date(data.jetzt).getTime() - Date.now();
    S.wer = data.wer;
    S.tuer = data.tuerchen.map(t => ({ ...t, ab: new Date(t.ab).getTime() }));
    S.geladen = true;
    screen("app"); render(); renderPush(); nachLink();
  } catch (err) {
    if (/Code stimmt nicht/.test(String(err?.message))) {
      try { localStorage.removeItem("tuer-code"); } catch {}
      S.code = null; screen("code"); toast("Der Code stimmt nicht.");
    } else if (!S.geladen) {
      screen(null); $("msg").hidden = false; $("msg").textContent = deutsch(err);
      setTimeout(laden, 8000);
    } else console.warn(err);
  }
}

/* ---------- Anzeige ---------- */
function offen(t) { return jetzt() >= t.ab; }
function darf(t) { return offen(t) || S.wer === "gerrit"; }

function wannText(t) {
  const rest = t.ab - jetzt();
  if (rest > 36 * 3600000) return kurzDatum(t.tag) + " ab " + C.STUNDE + " Uhr";
  if (rest > 18 * 3600000) return "Morgen ab " + C.STUNDE + " Uhr";
  const h = Math.floor(rest / 3600000), m = Math.ceil((rest % 3600000) / 60000);
  if (h <= 0) return "in " + m + " Min.";
  return "in " + h + " Std. " + (m === 60 ? 0 : m) + " Min.";
}

function render() {
  $("vorschau").hidden = S.wer !== "gerrit";
  const g = $("doors"); g.innerHTML = "";
  const auf = aufSet();
  S.tuer.forEach((t, i) => {
    const b = document.createElement("button");
    b.type = "button";
    const istOffen = offen(t), istAuf = auf.has(t.tag) && darf(t);
    b.className = "door" + (i === 0 || i === S.tuer.length - 1 ? " gross" : "") + (istAuf ? " auf" : istOffen ? " bereit" : " zu");
    b.dataset.tag = t.tag;
    b.setAttribute("aria-label", "Türchen " + nrOf(t.tag) + (istOffen ? (istAuf ? ": " + (t.titel || "offen") : ": offen") : ": öffnet " + kurzDatum(t.tag) + " um " + C.STUNDE + " Uhr"));

    const innen = document.createElement("div"); innen.className = "innen";
    if (t.vorschau && darf(t)) innen.style.backgroundImage = "url(" + t.vorschau + ")";
    const cap = document.createElement("div"); cap.className = "cap";
    const sm = document.createElement("small"); sm.textContent = nrOf(t.tag) + ". Dezember";
    cap.append(sm, document.createTextNode(darf(t) ? (t.titel || "") : ""));
    innen.append(cap);

    const vorne = document.createElement("div"); vorne.className = "vorne";
    vorne.innerHTML = '<span class="griff"></span>';
    const nr = document.createElement("span"); nr.className = "nr"; nr.textContent = nrOf(t.tag);
    const wann = document.createElement("span"); wann.className = "wann";
    if (istOffen) {
      const sch = document.createElement("span"); sch.className = "schleife";
      const heute = jetzt() - t.ab < 24 * 3600000;
      sch.textContent = heute ? (i === 0 ? "Frohe Weihnachten" : "Heute") : "Offen";
      vorne.append(sch);
      wann.textContent = "Antippen";
    } else wann.textContent = wannText(t);
    vorne.append(nr, wann);
    b.append(innen, vorne);

    if (S.wer === "gerrit") {
      const mk = document.createElement("span");
      if (!t.inhalt) { mk.className = "marke leer"; mk.textContent = "noch leer"; }
      else if (t.gesehen) { mk.className = "marke"; mk.textContent = "Jojo: " + tagUhr(new Date(t.gesehen).getTime()); }
      if (mk.className) b.append(mk);
    }
    b.onclick = () => tippen(t, b);
    g.append(b);
  });
  untertitel();
}

function untertitel() {
  const n = jetzt(), erstes = S.tuer[0], letztes = S.tuer[S.tuer.length - 1];
  let s = "";
  if (n < erstes.ab) {
    const tage = Math.round((dateOf(erstes.tag) - dateOf(heuteKey())) / 86400000);
    s = tage > 1 ? "Noch " + tage + " Tage bis zum ersten Türchen" : tage === 1 ? "Morgen um " + C.STUNDE + " Uhr geht's los" : "Heute um " + C.STUNDE + " Uhr geht's los";
  } else if (n >= letztes.ab) s = "Alle acht Türchen sind offen";
  else {
    s = "Jeden Morgen um " + C.STUNDE + " Uhr ein neues Türchen";
  }
  $("sub").textContent = s;
}
function heuteKey() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(jetzt()));
}

function tippen(t, b) {
  if (!darf(t)) {
    b.classList.remove("wackeln"); void b.offsetWidth; b.classList.add("wackeln");
    toast("Noch zu. Dieses Türchen öffnet " + langDatum(t.tag).replace(/^\w+, /, "am ") + " um " + C.STUNDE + " Uhr.");
    return;
  }
  if (!aufSet().has(t.tag)) {
    aufMerken(t.tag);
    b.classList.remove("bereit", "zu"); b.classList.add("auf");
    gesehen(t);
    setTimeout(() => zeigen(t.tag), 850);
  } else zeigen(t.tag);
}

function gesehen(t) {
  if (DEMO || S.wer !== "jojo" || !offen(t) || t.gesehen) return;
  t.gesehen = new Date(jetzt()).toISOString();
  db.rpc("tuer_gesehen", { p_code: S.code, p_tag: t.tag }).then(({ error }) => { if (error) console.warn(error); });
}

/* ---------- Grosse Ansicht ---------- */
function zugaenglich() { return S.tuer.filter(darf); }
async function zeigen(tag) {
  const t = S.tuer.find(x => x.tag === tag); if (!t) return;
  S.view = tag;
  $("view").hidden = false; document.body.style.overflow = "hidden";
  $("view").scrollTop = 0;
  $("v-datum").textContent = langDatum(tag);
  $("v-titel").textContent = t.titel || "Türchen " + nrOf(tag);
  const body = $("v-body"); body.innerHTML = "";
  (t.text || "").split(/\n\s*\n|\n/).map(s => s.trim()).filter(Boolean).forEach(abs => {
    const p = document.createElement("p"); p.textContent = abs; body.append(p);
  });
  const info = $("v-info");
  if (S.wer === "gerrit") {
    info.hidden = false;
    info.textContent = !t.inhalt ? "Dieses Türchen hat noch keinen Inhalt." :
      t.gesehen ? "Jojo hat es am " + tagUhr(new Date(t.gesehen).getTime()) + " Uhr zum ersten Mal geöffnet." :
      offen(t) ? "Jojo hat es noch nicht geöffnet." : "Für Jojo noch zu, öffnet " + kurzDatum(tag) + " um " + C.STUNDE + " Uhr.";
  } else info.hidden = true;

  const liste = zugaenglich(), i = liste.findIndex(x => x.tag === tag);
  $("v-prev").disabled = i <= 0; $("v-next").disabled = i < 0 || i >= liste.length - 1;

  const f = $("v-foto"); f.className = "v-foto"; f.innerHTML = '<div class="spinner"></div>';
  let src = S.fotos[tag];
  if (src === undefined) {
    try { src = await foto(tag); S.fotos[tag] = src; }
    catch (err) { console.warn(err); src = t.vorschau || null; }
  }
  if (S.view !== tag) return;
  f.innerHTML = "";
  if (src) { const img = new Image(); img.alt = t.titel || ""; img.src = src; f.append(img); }
  else f.className = "v-foto ohne";
}
async function foto(tag) {
  if (DEMO) return demoFoto(tag, 1200);
  const { data, error } = await db.rpc("tuer_foto", { p_code: S.code, p_tag: tag });
  if (error) throw error;
  return data || null;
}
function schliessen() { $("view").hidden = true; document.body.style.overflow = ""; S.view = null; }
function blaettern(r) {
  const liste = zugaenglich(), i = liste.findIndex(x => x.tag === S.view), n = liste[i + r];
  if (!n) return;
  if (!aufSet().has(n.tag)) { aufMerken(n.tag); gesehen(n); render(); }
  zeigen(n.tag);
}
$("v-close").onclick = schliessen;
$("v-prev").onclick = () => blaettern(-1);
$("v-next").onclick = () => blaettern(1);
document.addEventListener("keydown", e => {
  if ($("view").hidden) return;
  if (e.key === "Escape") schliessen();
  if (e.key === "ArrowLeft") blaettern(-1);
  if (e.key === "ArrowRight") blaettern(1);
});
// Wischen in der grossen Ansicht
{
  let x0 = null, y0 = null;
  $("view").addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  $("view").addEventListener("touchend", e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) blaettern(dx < 0 ? 1 : -1);
    x0 = null;
  }, { passive: true });
}

// Aus einer Benachrichtigung: ?tag=2026-12-24 direkt oeffnen
function oeffneTag(tag) {
  const t = S.tuer.find(x => x.tag === tag); if (!t || !darf(t)) return;
  const b = document.querySelector('.door[data-tag="' + tag + '"]');
  if (b) { b.scrollIntoView({ block: "center", behavior: "smooth" }); setTimeout(() => tippen(t, b), 500); }
}
function nachLink() {
  if (nachLink.done) return; nachLink.done = true;
  const tag = P.get("tag"); if (tag) oeffneTag(tag);
}
if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", e => { if (e.data?.oeffne) { schliessen(); laden().then(() => oeffneTag(e.data.oeffne)); } });

// Jede halbe Minute: Countdown weiterzaehlen, neu laden, sobald ein Tuerchen aufgeht
setInterval(() => {
  if (!S.tuer.length) return;
  const wirdOffen = S.tuer.some(t => !t.offen && jetzt() >= t.ab);
  if (wirdOffen && !DEMO) { S.tuer.forEach(t => t.offen = jetzt() >= t.ab); laden(); }
  else if ($("view").hidden) render();
}, 30000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.geladen && !DEMO) laden(); });

/* ---------- Push ---------- */
const istIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
const pushSupported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
let pushOn = false;
async function currentSub() {
  if (!pushSupported) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}
function b64ToBytes(b64) {
  const p = "=".repeat((4 - b64.length % 4) % 4), s = atob((b64 + p).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
async function renderPush() {
  $("install").hidden = !(istIOS && !standalone) || DEMO;
  const card = $("push-card");
  if (DEMO || !pushSupported || (istIOS && !standalone)) { card.hidden = true; return; }
  card.hidden = false;
  const sub = await currentSub();
  pushOn = !!sub && Notification.permission === "granted";
  if (pushOn && !renderPush.synced) {
    renderPush.synced = true;
    const j = sub.toJSON();
    db.rpc("tuer_abo", { p_code: S.code, p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }).then(({ error }) => { if (error) console.warn(error); });
  }
  $("push-text").textContent = pushOn
    ? (S.wer === "gerrit" ? "Ist eingeschaltet. Du bekommst um 8 Uhr Bescheid und wenn Jojo ein Türchen öffnet." : "Ist eingeschaltet.")
    : Notification.permission === "denied" ? "Benachrichtigungen sind blockiert. Erlaube sie in den Einstellungen des Handys." : "Damit du kein Türchen verpasst.";
  $("push-btn").textContent = pushOn ? "Ausschalten" : "Einschalten";
  $("push-btn").classList.toggle("ghost", pushOn);
  $("push-test").hidden = !pushOn;
}
$("push-btn").onclick = async () => {
  const btn = $("push-btn"); btn.disabled = true;
  try {
    if (pushOn) {
      const sub = await currentSub();
      if (sub) { await db.rpc("tuer_abo_weg", { p_code: S.code, p_endpoint: sub.endpoint }); await sub.unsubscribe(); }
      toast("Ausgeschaltet.");
    } else {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { toast("Ohne Erlaubnis geht es leider nicht."); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(C.VAPID_PUBLIC) });
      const j = sub.toJSON();
      const { error } = await db.rpc("tuer_abo", { p_code: S.code, p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
      if (error) throw error;
      renderPush.synced = true;
      toast("Eingeschaltet. Ab jetzt kommt morgens eine Nachricht.");
    }
  } catch (err) { console.warn(err); toast(deutsch(err)); }
  finally { btn.disabled = false; renderPush(); }
};
$("push-test").onclick = async () => {
  const sub = await currentSub(); if (!sub) return renderPush();
  const { error } = await db.rpc("tuer_test", { p_code: S.code, p_endpoint: sub.endpoint });
  toast(error ? deutsch(error) : "Test ist unterwegs.");
};

/* ---------- Vorschau ohne Server ---------- */
function demoFoto(tag, w) {
  const c = document.createElement("canvas"); c.width = w; c.height = Math.round(w * .75);
  const x = c.getContext("2d"), n = nrOf(tag), hue = (n - 24) * 38 + 190;
  const gr = x.createLinearGradient(0, 0, c.width, c.height);
  gr.addColorStop(0, "hsl(" + hue + ",45%,55%)"); gr.addColorStop(1, "hsl(" + (hue + 50) + ",50%,28%)");
  x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "rgba(255,255,255,.85)"; x.font = "700 " + Math.round(w / 9) + "px Georgia"; x.textAlign = "center";
  x.fillText("Foto " + n + ".12.", c.width / 2, c.height / 2 + w / 30);
  return c.toDataURL("image/jpeg", .8);
}
function demoLaden() {
  const j = P.get("jetzt");
  S.offset = j ? new Date(j).getTime() - Date.now() : 0;
  S.wer = DEMO === "gerrit" ? "gerrit" : "jojo";
  const titel = ["Wie alles anfing", "Unser erstes Date", "Gizmo", "Buddy", "Der Sommer", "Unterwegs im weißen Seat", "Die Partykeller-Leute", "2027: Italien"];
  S.tuer = [];
  for (let i = 0; i < 8; i++) {
    const tag = "2026-12-" + (24 + i), ab = new Date(tag + "T0" + C.STUNDE + ":00:00+01:00").getTime();
    const sicht = S.wer === "gerrit" || jetzt() >= ab, leer = i === 6;
    S.tuer.push({ tag, ab, offen: jetzt() >= ab, inhalt: !leer, gesehen: null,
      titel: sicht && !leer ? titel[i] : null,
      text: sicht && !leer ? "Hier steht später der Text für den " + (24 + i) + ". Dezember. Zwei bis fünf Sätze, eine Erinnerung an etwas, das ihr zusammen erlebt habt.\nEin zweiter Absatz sieht so aus." : null,
      vorschau: sicht && !leer ? demoFoto(tag, 360) : null });
  }
  S.geladen = true;
  screen("app"); render(); renderPush(); nachLink();
}

/* ---------- Schnee ---------- */
{
  const cv = $("snow"), x = cv.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w, h, flocken = [];
  const groesse = () => {
    const r = devicePixelRatio || 1; w = innerWidth; h = innerHeight;
    cv.width = w * r; cv.height = h * r; x.setTransform(r, 0, 0, r, 0, 0);
    flocken = Array.from({ length: Math.round(w * h / 14000) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.8 + .6, v: Math.random() * .35 + .15, p: Math.random() * 6.28 }));
  };
  const malen = () => {
    x.clearRect(0, 0, w, h); x.fillStyle = "rgba(255,255,255,.75)";
    for (const f of flocken) {
      if (!still) { f.y += f.v; f.p += .01; f.x += Math.sin(f.p) * .25; if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; } }
      x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.29); x.fill();
    }
    if (!still) requestAnimationFrame(malen);
  };
  addEventListener("resize", () => { groesse(); if (still) malen(); });
  groesse(); malen();
}

/* ---------- Start ---------- */
$("kicker").textContent = C.FUER; $("titel").textContent = C.TITEL;
if ("serviceWorker" in navigator && !DEMO) navigator.serviceWorker.register("sw.js").catch(console.warn);
if (DEMO) laden();
else {
  db = supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, { auth: { persistSession: false } });
  S.code = codeAusLink();
  if (S.code) laden(); else screen("code");
}
}

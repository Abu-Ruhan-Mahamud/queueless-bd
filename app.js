/* QueueLess BD — Round 1 static prototype.
   Frontend-only. Every result below is scripted sample data for the demo:
   there is no backend, database, API call or AI model in this file. */

(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  let lang = "en";

  /* ---------- language ---------- */
  function applyLang() {
    document.body.classList.toggle("bn", lang === "bn");
    document.documentElement.lang = lang;
    $$("[data-en]").forEach(el => { el.textContent = el.dataset[lang]; });
    $("#langBtn").textContent = lang === "en" ? "বাংলা" : "English";
    renderResult(); renderDoctor(); renderAlerts();
  }
  $("#langBtn").addEventListener("click", () => { lang = lang === "en" ? "bn" : "en"; applyLang(); });

  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 3200);
  }

  /* ---------- tabs ---------- */
  $$(".tab").forEach(b => b.addEventListener("click", () => {
    $$(".tab").forEach(x => x.classList.toggle("active", x === b));
    $$(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + b.dataset.view));
    if (b.dataset.view === "ussd" && ussd.state === "idle") ussdRender();
  }));

  /* ---------- patient flow ---------- */
  function goStep(n) {
    n = Number(n);
    $$(".pstep").forEach(s => s.classList.toggle("active", s.dataset.step === String(n)));
    $("#pScreen").scrollTop = 0;
    if (n === 1) resetTriage();
    if (n === 4) buildToken();
  }
  $$("[data-next]").forEach(b => b.addEventListener("click", () => goStep(b.dataset.next)));
  $$(".seg").forEach(seg => seg.addEventListener("click", e => {
    if (e.target.tagName !== "BUTTON") return;
    $$("button", seg).forEach(x => x.classList.toggle("on", x === e.target));
  }));

  // Scripted demo outcomes (sample). The build phase replaces this table with the real triage service.
  const ROUTES = {
    chest:  { level: "prio", dept: "Cardiology OPD", bn: "হৃদরোগ বহির্বিভাগ", room: "Room 210 · 2nd floor", prefix: "C",
              why: { en: "Chest pain or breathlessness is checked by cardiology first, ahead of routine cases.", bn: "বুকে ব্যথা বা শ্বাসকষ্ট হলে আগে হৃদরোগ বিভাগে দেখানো হয়, সাধারণ রোগীর আগে।" } },
    fever:  { level: "routine", dept: "Medicine OPD", bn: "মেডিসিন বহির্বিভাগ", room: "Room 104 · Ground floor", prefix: "M",
              why: { en: "Fever with no danger signs goes to general medicine.", bn: "বিপদ-সংকেত ছাড়া জ্বর হলে মেডিসিন বিভাগে।" } },
    child:  { level: "prio", dept: "Paediatrics OPD", bn: "শিশু বহির্বিভাগ", room: "Room 118 · Ground floor", prefix: "P",
              why: { en: "Sick children are seen in paediatrics and get priority in the queue.", bn: "অসুস্থ শিশুদের শিশু বিভাগে দেখা হয় এবং লাইনে অগ্রাধিকার পায়।" } },
    preg:   { level: "prio", dept: "Obstetrics & Gynae OPD", bn: "প্রসূতি ও স্ত্রীরোগ বহির্বিভাগ", room: "Room 132 · 1st floor", prefix: "G",
              why: { en: "Pregnancy-related problems go to obstetrics with priority.", bn: "গর্ভকালীন সমস্যায় প্রসূতি বিভাগে অগ্রাধিকার।" } },
    bone:   { level: "routine", dept: "Orthopaedics OPD", bn: "অর্থোপেডিক বহির্বিভাগ", room: "Room 205 · 2nd floor", prefix: "O",
              why: { en: "Bone and joint pain without injury or danger signs goes to orthopaedics.", bn: "আঘাত বা বিপদ-সংকেত ছাড়া হাড়-জোড়ার ব্যথায় অর্থোপেডিক বিভাগে।" } },
    skin:   { level: "routine", dept: "Dermatology OPD", bn: "চর্মরোগ বহির্বিভাগ", room: "Room 141 · 1st floor", prefix: "D",
              why: { en: "Skin problems go to dermatology.", bn: "চর্মরোগে চর্মরোগ বিভাগে।" } },
    follow: { level: "routine", dept: "Medicine OPD (follow-up)", bn: "মেডিসিন ফলো-আপ", room: "Room 106 · Ground floor", prefix: "F",
              why: { en: "Routine follow-ups get a separate, faster counter.", bn: "নিয়মিত ফলো-আপের জন্য আলাদা, দ্রুত কাউন্টার।" } }
  };
  const triage = { c: null, dur: null, danger: null };

  function resetTriage() {
    triage.c = triage.dur = triage.danger = null;
    $$("#complaints button,#durations button,#danger button").forEach(b => b.classList.remove("on"));
    $("#q2").classList.add("hidden"); $("#q3").classList.add("hidden"); $("#toResult").classList.add("hidden");
    token.delay = 0; token.ahead = 12;
  }
  $("#complaints").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    $$("#complaints button").forEach(x => x.classList.toggle("on", x === b));
    triage.c = b.dataset.c; $("#q2").classList.remove("hidden");
  });
  $("#durations").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    $$("#durations button").forEach(x => x.classList.toggle("on", x === b));
    triage.dur = $$("#durations button").indexOf(b); $("#q3").classList.remove("hidden");
  });
  $("#danger").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    $$("#danger button").forEach(x => x.classList.toggle("on", x === b));
    triage.danger = b.dataset.d === "yes"; $("#toResult").classList.remove("hidden");
    renderResult();
  });

  function currentRoute() {
    const r = Object.assign({}, ROUTES[triage.c || "fever"]);
    if (triage.c === "fever" && triage.dur === 2) {
      r.level = "prio";
      r.why = { en: "Fever for more than a week is moved up the queue for an earlier check.", bn: "এক সপ্তাহের বেশি জ্বর হলে আগে দেখার জন্য লাইনে এগিয়ে দেওয়া হয়।" };
    }
    if (triage.danger) {
      r.level = "urgent"; r.dept = "Emergency"; r.bn = "জরুরি বিভাগ"; r.room = "Emergency gate · open 24 hours"; r.prefix = "E";
      r.why = { en: "A danger sign was reported, so the OPD queue is skipped.", bn: "বিপদ-সংকেত জানানো হয়েছে, তাই বহির্বিভাগের লাইন বাদ।" };
    }
    return r;
  }
  function renderResult() {
    const r = currentRoute();
    const labels = { routine: ["ROUTINE", "সাধারণ"], prio: ["PRIORITY", "অগ্রাধিকার"], urgent: ["URGENT", "জরুরি"] };
    const card = $("#resultCard");
    card.className = "result" + (r.level === "prio" ? " prio" : r.level === "urgent" ? " urgent" : "");
    $("#rLevel").textContent = labels[r.level][lang === "en" ? 0 : 1];
    $("#rDept").textContent = r.dept; $("#rDeptBn").textContent = r.bn; $("#rRoom").textContent = r.room;
    $("#rWhy").textContent = r.why[lang];
    $("#emergencyBox").classList.toggle("hidden", r.level !== "urgent");
    $("#getToken").classList.toggle("hidden", r.level === "urgent");
  }

  /* ---------- token ---------- */
  const token = { ahead: 12, delay: 0, base: 11 * 60 + 15 };
  function fmt(mins) {
    let h = Math.floor(mins / 60), m = mins % 60, ap = h >= 12 ? "PM" : "AM";
    h = h > 12 ? h - 12 : h; return h + ":" + String(m).padStart(2, "0") + (ap ? " " + ap : "");
  }
  const bnDigits = s => String(s).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
  function buildToken() {
    const r = currentRoute();
    const num = r.prefix + "-0" + (40 + (triage.c ? triage.c.length : 7));
    token.num = num; token.dept = r.dept; token.bnDept = r.bn; token.room = r.room.split(" · ")[0];
    $("#tNum").textContent = num;
    $("#tDept").textContent = r.dept + " · " + token.room;
    drawQR(num);
    updateToken(false);
  }
  function updateToken(flash, note) {
    const start = token.base + token.delay - (12 - token.ahead) * 4;
    $("#tWindow").textContent = fmt(start) + " – " + fmt(start + 15);
    $("#tAhead").textContent = token.ahead;
    $("#tBar").style.width = Math.round(((14 - token.ahead) / 14) * 100) + "%";
    const w = bnDigits(fmt(start).replace(/ [AP]M/, "")) + "–" + bnDigits(fmt(start + 15).replace(/ [AP]M/, ""));
    let msg = `টোকেন ${token.num}, ${token.bnDept}। আনুমানিক সময় ${w}। আপনার আগে ৫ জন থাকলে আবার SMS পাবেন।`;
    if (note === "delay") msg = `দুঃখিত, ডাক্তার জরুরি কাজে আটকে আছেন। টোকেন ${token.num}-এর নতুন সময় ${w}। এখন রওনা দেওয়ার দরকার নেই।`;
    if (note === "near") msg = `টোকেন ${token.num}: আপনার আগে আর ${bnDigits(token.ahead)} জন। এখন ${token.room}-এর সামনে আসুন।`;
    if (note === "now") msg = `টোকেন ${token.num}: এখন আপনার পালা। ${token.room}-এ প্রবেশ করুন।`;
    $("#smsText").textContent = msg;
    if (flash) { const s = $("#smsBox"); s.classList.add("flash"); setTimeout(() => s.classList.remove("flash"), 900); }
  }
  $("#simAdvance").addEventListener("click", () => {
    if (token.ahead === 0) return toast(lang === "en" ? "It's your turn." : "এখন আপনার পালা।");
    token.ahead = Math.max(0, token.ahead - (token.ahead > 6 ? 3 : 1));
    const note = token.ahead === 0 ? "now" : token.ahead <= 5 ? "near" : null;
    updateToken(!!note, note);
  });
  $("#simDelay").addEventListener("click", () => {
    token.delay += 20; updateToken(true, "delay");
    toast(lang === "en" ? "Doctor delayed 20 min: every later window shifted and SMS sent." : "ডাক্তার ২০ মিনিট দেরি: পরের সব সময় বদলানো হয়েছে ও SMS গেছে।");
  });
  function drawQR(seed) {
    const q = $("#qr"); q.innerHTML = "";
    let h = 0; for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    for (let i = 0; i < 121; i++) {
      const x = i % 11, y = Math.floor(i / 11);
      const finder = (x < 3 && y < 3) || (x > 7 && y < 3) || (x < 3 && y > 7);
      h = (h * 1103515245 + 12345) >>> 0;
      const on = finder ? !(x % 10 === 1 && y % 10 === 1) && !((x === 1 || x === 9) && y === 1) : (h >> 16) & 1;
      const c = document.createElement("i"); if (!on) c.className = "w"; q.appendChild(c);
    }
  }

  /* ---------- USSD simulator ---------- */
  const H = ["Dhaka Medical College", "Chittagong Medical College", "Cumilla Sadar Hospital"];
  const ussd = { state: "idle", buf: "", data: {} };
  const SCREENS = {
    idle: () => "QueueLess BD\n\n*123# ডায়াল করুন\n(Dial *123#)",
    menu: () => "QueueLess BD\n1. সিরিয়াল নিন\n2. আমার টোকেন\n3. টোকেন বাতিল\n0. বের হন",
    hosp: () => "হাসপাতাল বেছে নিন:\n1. ঢাকা মেডিকেল\n2. চট্টগ্রাম মেডিকেল\n3. কুমিল্লা সদর",
    comp: () => "প্রধান সমস্যা:\n1. বুকে ব্যথা/শ্বাসকষ্ট\n2. জ্বর\n3. শিশুর অসুখ\n4. গর্ভকালীন\n5. অন্যান্য",
    danger: () => "এখন কি অজ্ঞান, বেশি\nরক্তপাত বা শ্বাস নিতে\nকষ্ট হচ্ছে?\n1. হ্যাঁ\n2. না",
    confirm: () => `${ussd.data.dept}\n${H[ussd.data.h]}\nকাল ${ussd.data.win}\n1. নিশ্চিত করুন\n2. বাতিল`,
    emerg: () => "এখনই জরুরি বিভাগে\nযান। লাইনে দাঁড়াবেন\nনা। জরুরি গেটে\nজানানো হয়েছে।\n\n(ডেমো)",
    done: () => "ধন্যবাদ!\nআপনার টোকেন SMS-এ\nপাঠানো হচ্ছে...",
    sms: () => `[SMS] QueueLess\nটোকেন ${ussd.data.tok}\n${ussd.data.dept}\nকাল ${ussd.data.win}\nআগে ৫ জন থাকলে\nআবার SMS পাবেন।`,
    mytok: () => "টোকেন M-047\nমেডিসিন, রুম ১০৪\nআপনার আগে ১২ জন\nসময় ১১:১৫–১১:৩০",
    cancel: () => "টোকেন M-047 বাতিল\nকরা হয়েছে। স্লটটি\nঅন্য রোগী পাবেন।\nধন্যবাদ।",
    bye: () => "সেশন শেষ।\n\nQueueLess BD"
  };
  const DEPTS = ["হৃদরোগ বহির্বিভাগ", "মেডিসিন বহির্বিভাগ", "শিশু বহির্বিভাগ", "প্রসূতি বহির্বিভাগ", "মেডিসিন বহির্বিভাগ"];
  const TOKS = ["C-031", "M-058", "P-022", "G-019", "M-059"];
  function ussdRender() { $("#ussdScreen").textContent = SCREENS[ussd.state](); $("#ussdInput").textContent = ussd.buf; }
  function ussdKey(k) {
    if (k === "end") { ussd.state = "idle"; ussd.buf = ""; return ussdRender(); }
    if (k === "clr") { ussd.buf = ussd.buf.slice(0, -1); return ussdRender(); }
    if (ussd.state === "idle") {
      if (k === "call") {
        if (ussd.buf === "*123#") { ussd.state = "menu"; ussd.buf = ""; }
        else { ussd.buf = ""; $("#ussdScreen").textContent = "ভুল কোড।\n*123# চেষ্টা করুন।"; return; }
      } else ussd.buf += k;
      return ussdRender();
    }
    if (!/^\d$/.test(k)) return;
    const n = +k, s = ussd.state;
    if (s === "menu") ussd.state = n === 1 ? "hosp" : n === 2 ? "mytok" : n === 3 ? "cancel" : n === 0 ? "bye" : s;
    else if (s === "hosp" && n >= 1 && n <= 3) { ussd.data.h = n - 1; ussd.state = "comp"; }
    else if (s === "comp" && n >= 1 && n <= 5) {
      ussd.data.dept = DEPTS[n - 1]; ussd.data.tok = TOKS[n - 1];
      ussd.data.win = ["৯:৩০–৯:৪৫", "১০:৪৫–১১:০০", "৯:৪৫–১০:০০", "১০:০০–১০:১৫", "১১:০০–১১:১৫"][n - 1];
      ussd.state = "danger";
    }
    else if (s === "danger") ussd.state = n === 1 ? "emerg" : n === 2 ? "confirm" : s;
    else if (s === "confirm") {
      if (n === 1) { ussd.state = "done"; setTimeout(() => { if (ussd.state === "done") { ussd.state = "sms"; ussdRender(); } }, 1600); }
      else if (n === 2) ussd.state = "bye";
    }
    ussdRender();
  }
  $$(".fp-keys button").forEach(b => b.addEventListener("click", () => ussdKey(b.dataset.k)));
  $("#ussdAuto").addEventListener("click", () => {
    ussd.state = "idle"; ussd.buf = ""; ussdRender();
    "*123#".split("").forEach((c, i) => setTimeout(() => ussdKey(c), 180 * (i + 1)));
    setTimeout(() => ussdKey("call"), 180 * 7);
  });
  ussdRender();

  /* ---------- doctor ---------- */
  const QUEUE = [
    { t: "M-041", n: "Abdul Karim", a: "58 M", c: "Chest discomfort on exertion, 3 days", bn: "হাঁটলে বুকে চাপ, ৩ দিন", p: "p", s: "here", note: "Diabetic for 6 years (self-reported). Asked to see cardiology if ECG abnormal." },
    { t: "M-042", n: "Rahima Begum", a: "34 F", c: "Fever and body ache, 2–3 days", bn: "জ্বর ও শরীর ব্যথা, ২–৩ দিন", p: "r", s: "here", note: "No danger signs. Took paracetamol at home." },
    { t: "M-043", n: "Md. Sohel", a: "26 M", c: "Fever for more than a week", bn: "এক সপ্তাহের বেশি জ্বর", p: "p", s: "here", note: "Moved up: prolonged fever. Consider dengue / typhoid tests." },
    { t: "M-044", n: "Nasrin Akter", a: "45 F", c: "Follow-up: blood pressure", bn: "ফলো-আপ: রক্তচাপ", p: "r", s: "way", note: "Last visit 4 weeks ago. Booked via USSD." },
    { t: "M-045", n: "Jahangir Alam", a: "62 M", c: "Cough and breathlessness, 1 week", bn: "কাশি ও শ্বাসকষ্ট, ১ সপ্তাহ", p: "p", s: "way", note: "Smoker (self-reported)." },
    { t: "M-046", n: "Shirin Sultana", a: "29 F", c: "Abdominal pain, 2 days", bn: "পেটে ব্যথা, ২ দিন", p: "r", s: "risk", note: "Not yet arrived; no-show likely, slot can be offered to walk-in." },
    { t: "M-047", n: "You (demo)", a: "—", c: "Fever, 2–3 days", bn: "জ্বর, ২–৩ দিন", p: "r", s: "way", note: "Booked through the patient app demo." }
  ];
  let seen = 34;
  function stLabel(s) {
    return { here: ["Arrived · QR scanned", "পৌঁছেছেন · QR স্ক্যান"], way: ["On the way · ETA 10 min", "আসছেন · ১০ মিনিট"], risk: ["Not arrived · no-show risk", "আসেননি · অনুপস্থিতির ঝুঁকি"] }[s][lang === "en" ? 0 : 1];
  }
  function pLabel(p) { return { r: ["Routine", "সাধারণ"], p: ["Priority", "অগ্রাধিকার"], u: ["Urgent", "জরুরি"] }[p][lang === "en" ? 0 : 1]; }
  function renderDoctor() {
    const now = QUEUE[0];
    const L = lang === "en";
    $("#nowCard").innerHTML = now ? `
      <div class="card-h">${L ? "Now seeing" : "এখন দেখছেন"}</div>
      <div class="now-token">${now.t}</div>
      <div class="now-name">${now.n}</div>
      <div class="now-meta">${now.a} · <span class="pill ${now.p}">${pLabel(now.p)}</span></div>
      <div class="now-block"><div class="lbl">${L ? "Chief complaint (pre-screened)" : "প্রধান সমস্যা (প্রাক-যাচাইকৃত)"}</div>${now.c}<div class="bn">${now.bn}</div></div>
      <div class="now-block"><div class="lbl">${L ? "Triage notes" : "ট্রায়াজ নোট"}</div>${now.note}</div>
      <button class="btn" id="callNext">${L ? "Done · call next patient" : "শেষ · পরের রোগী ডাকুন"}</button>`
      : `<div class="card-h">${L ? "Queue empty" : "লাইন খালি"}</div>`;
    $("#qBody").innerHTML = QUEUE.slice(1).map(q => `
      <tr><td><b>${q.t}</b></td><td>${q.n}<div class="st">${q.a}</div></td>
      <td>${q.c}<div class="bn">${q.bn}</div></td>
      <td><span class="pill ${q.p}">${pLabel(q.p)}</span></td>
      <td class="st ${q.s === "here" ? "here" : ""}">${stLabel(q.s)}</td></tr>`).join("");
    $("#dSeen").textContent = seen; $("#dWait").textContent = 34 + QUEUE.length;
    const btn = $("#callNext");
    if (btn) btn.addEventListener("click", () => {
      QUEUE.shift(); seen++; renderDoctor();
      if (QUEUE[0]) toast((L ? "Called " : "ডাকা হলো ") + QUEUE[0].t + (L ? " · SMS sent to the next 5 patients" : " · পরের ৫ জনকে SMS গেছে"));
    });
  }

  /* ---------- admin ---------- */
  const DEPTS_EN = ["Medicine", "Cardiology", "Paediatrics", "Obs & Gynae", "Orthopaedics", "Dermatology", "ENT"];
  const HOURS = ["8", "9", "10", "11", "12", "1", "2", "3"];
  const LOAD = [
    [3, 5, 5, 4, 3, 2, 2, 1], [2, 3, 4, 3, 2, 2, 1, 1], [2, 4, 4, 3, 3, 2, 1, 1], [2, 3, 3, 3, 2, 2, 1, 1],
    [1, 2, 3, 2, 2, 1, 1, 1], [1, 1, 2, 2, 1, 1, 1, 1], [1, 2, 2, 1, 1, 1, 1, 1]
  ];
  const heat = $("#heat");
  heat.innerHTML = `<div></div>` + HOURS.map(h => `<div class="hh">${h}${+h >= 8 && +h <= 11 ? "am" : "pm"}</div>`).join("") +
    DEPTS_EN.map((d, i) => `<div class="hl">${d}</div>` + LOAD[i].map(v => `<div class="c l${v}">${[0, 8, 19, 34, 52, 71][v]}</div>`).join("")).join("");
  function renderAlerts() {
    const L = lang === "en";
    $("#alerts").innerHTML = `
      <div class="alert red"><b>${L ? "Medicine OPD over capacity 9–11 am" : "মেডিসিন বহির্বিভাগে ৯–১১টায় অতিরিক্ত ভিড়"}</b>${L ? "71 waiting vs 4 doctors. Dermatology has 8 waiting." : "৪ জন ডাক্তারের বিপরীতে ৭১ জন অপেক্ষায়। চর্মরোগে মাত্র ৮ জন।"}<br><button class="btn" data-act="move">${L ? "Move 1 doctor from Dermatology" : "চর্মরোগ থেকে ১ জন ডাক্তার সরান"}</button></div>
      <div class="alert"><b>${L ? "14 likely no-shows in Paediatrics" : "শিশু বিভাগে সম্ভাব্য ১৪ জন অনুপস্থিত"}</b>${L ? "Booked by phone, haven't confirmed. Offer their slots to walk-ins." : "ফোনে বুক করেছেন, নিশ্চিত করেননি। স্লটগুলো সরাসরি আসা রোগীদের দিন।"}<br><button class="btn" data-act="refill">${L ? "Release slots to walk-ins" : "স্লট ছেড়ে দিন"}</button></div>
      <div class="alert teal"><b>${L ? "Gate kiosk 2 paper low" : "গেট কিয়স্ক ২-এ কাগজ কম"}</b>${L ? "About 60 tokens left at current rate." : "বর্তমান হারে আর প্রায় ৬০টি টোকেন।"}</div>`;
    $$("#alerts [data-act]").forEach(b => b.addEventListener("click", () => {
      toast(b.dataset.act === "move"
        ? (L ? "Doctor reassigned. 71 Medicine patients' windows recalculated; SMS sent." : "ডাক্তার পুনর্বণ্টন হয়েছে। মেডিসিনের ৭১ জনের সময় হালনাগাদ, SMS গেছে।")
        : (L ? "14 slots released to the walk-in queue." : "১৪টি স্লট সরাসরি আসা রোগীদের জন্য ছাড়া হয়েছে।"));
      b.disabled = true; b.style.opacity = .5;
    }));
  }
  $("#adminDelay").addEventListener("click", () => toast(lang === "en"
    ? "Dr. Rahman +30 min: 46 later patients get new windows by SMS. Nobody needs to leave home early."
    : "ডা. রহমান +৩০ মিনিট: পরের ৪৬ জন SMS-এ নতুন সময় পেলেন। কাউকে আগে রওনা দিতে হবে না।"));
  const FC = [180, 310, 290, 220, 160, 120, 90, 60];
  const max = Math.max(...FC);
  $("#bars").innerHTML = FC.map((v, i) => `<div class="b ${v === max ? "pk" : ""}"><em>${v}</em><i style="height:${(v / max) * 130}px"></i><span>${HOURS[i]}${i < 4 ? "am" : "pm"}</span></div>`).join("");

  applyLang();
})();

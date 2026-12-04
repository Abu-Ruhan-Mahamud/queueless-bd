/* QueueLess BD — Round 1 static prototype (Team Alu_Vorta).
   Frontend-only: one shared in-browser queue drives every screen.
   There is no backend, database, API call, SMS gateway or AI model in this file.
   The symptom check is plain keyword highlighting for the demo; the trained
   Bangla triage model is built in the official build window (from 11 Dec). */

(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  let lang = "en";
  const t = (en, bn) => (lang === "en" ? en : bn);
  const BND = "০১২৩৪৫৬৭৮৯";
  const bnNum = s => String(s).replace(/\d/g, d => BND[d]);
  const N = n => (lang === "en" ? String(n) : bnNum(n));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function fmt(m) {
    m = Math.round(m); const h = Math.floor(m / 60) % 24, mm = m % 60, h12 = h % 12 || 12;
    const s = h12 + ":" + String(mm).padStart(2, "0");
    if (lang === "en") return s + (h >= 12 ? " PM" : " AM");
    return (h < 12 ? "সকাল " : h < 15 ? "দুপুর " : h < 18 ? "বিকেল " : "সন্ধ্যা ") + bnNum(s);
  }
  const round5 = m => Math.ceil(m / 5) * 5;

  /* ---------------- shared state ---------------- */
  const S = { now: 10 * 60 + 30, sms: [], audit: [], emerg: [], seen: { 0: 18, 1: 15 }, noShow: 0, you: null };

  const D = {
    MED:  { en: "Medicine OPD", bn: "মেডিসিন বহির্বিভাগ", p: "M", room: "104", floor: 0, block: "A", consult: 6, docs: [{ n: "Dr. Farhana Akter", a: true }, { n: "Dr. Kamrul Hasan", a: true }] },
    CARD: { en: "Cardiology OPD", bn: "হৃদরোগ বহির্বিভাগ", p: "C", room: "210", floor: 2, block: "A", consult: 8, docs: [{ n: "Dr. Rafiqul Islam", a: true }] },
    PAED: { en: "Paediatrics OPD", bn: "শিশু বহির্বিভাগ", p: "P", room: "118", floor: 0, block: "A", consult: 7, docs: [{ n: "Dr. Nusrat Jahan", a: true }, { n: "Dr. Imran Hossain", a: true }] },
    GYN:  { en: "Obs & Gynae OPD", bn: "প্রসূতি ও স্ত্রীরোগ", p: "G", room: "132", floor: 1, block: "A", consult: 8, docs: [{ n: "Dr. Salma Khatun", a: true }] },
    ORTH: { en: "Orthopaedics OPD", bn: "অর্থোপেডিক বহির্বিভাগ", p: "O", room: "205", floor: 2, block: "A", consult: 6, docs: [{ n: "Dr. Mizanur Rahman", a: true }] },
    DERM: { en: "Dermatology OPD", bn: "চর্মরোগ বহির্বিভাগ", p: "D", room: "141", floor: 1, block: "A", consult: 5, docs: [{ n: "Dr. Tahmina Sultana", a: true }, { n: "Dr. Arif Chowdhury", a: true }] },
    ENT:  { en: "ENT OPD", bn: "নাক-কান-গলা বহির্বিভাগ", p: "N", room: "146", floor: 1, block: "A", consult: 6, docs: [{ n: "Dr. Shahidul Alam", a: true }] },
    SURG: { en: "General Surgery OPD", bn: "সার্জারি বহির্বিভাগ", p: "S", room: "152", floor: 1, block: "A", consult: 7, docs: [{ n: "Dr. Mahbub Alam", a: true }] },
    LAB:  { en: "Laboratory", bn: "ল্যাবরেটরি", p: "L", room: "B-12", floor: 0, block: "B", consult: 4, service: true, docs: [{ n: "Sample counter 1", a: true }, { n: "Sample counter 2", a: true }] },
    PHARM:{ en: "Pharmacy", bn: "ফার্মেসি", p: "R", room: "C-3", floor: 0, block: "C", consult: 3, service: true, docs: [{ n: "Counter 3", a: true }] }
  };
  Object.values(D).forEach((d, i) => { d.next = 21 + i * 3; d.delay = 0; d.docs.forEach(x => { x.cur = null; x.left = 0; }); });
  const dname = k => t(D[k].en, D[k].bn);

  const P = []; let seq = 0;
  function addP(o) {
    const d = D[o.dept];
    o.seq = ++seq; o.at = S.now; o.tok = d.p + "-" + String(d.next++).padStart(3, "0");
    o.status = o.status || "waiting"; o.prio = o.prio || "routine";
    if (o.checked === undefined) o.checked = seq % 3 !== 0;
    o.channel = o.channel || ["App", "USSD", "Kiosk"][seq % 3];
    P.push(o); return o;
  }

  // seed (sample people, illustrative only)
  const NAMES = ["Rahima Begum", "Md. Sohel", "Nasrin Akter", "Jahangir Alam", "Shirin Sultana", "Abdur Rob", "Kulsum Bibi", "Hasan Mahmud", "Ruma Das", "Nurul Amin", "Fatema Khatun", "Bablu Mia", "Sumi Chakma", "Rafiq Uddin", "Lipi Barua", "Anwar Hossain", "Moyna Begum", "Kamal Uddin"];
  const GEN = {
    MED: ["Fever and body ache, 2 days", "জ্বর ও শরীর ব্যথা, ২ দিন"], CARD: ["Chest discomfort on walking", "হাঁটলে বুকে অস্বস্তি"],
    PAED: ["Child with fever and cough", "শিশুর জ্বর ও কাশি"], GYN: ["Antenatal check, 7 months", "গর্ভকালীন চেকআপ, ৭ মাস"],
    ORTH: ["Knee pain, 3 weeks", "হাঁটুতে ব্যথা, ৩ সপ্তাহ"], DERM: ["Itchy rash, 1 week", "চুলকানি ও ফুসকুড়ি, ১ সপ্তাহ"],
    ENT: ["Ear pain and discharge", "কানে ব্যথা ও পুঁজ"], SURG: ["Lump in the abdomen, 1 month", "পেটে চাকা, ১ মাস"], LAB: ["CBC blood test", "সিবিসি রক্ত পরীক্ষা"], PHARM: ["Prescription collection", "ওষুধ সংগ্রহ"]
  };
  let ni = 0;
  function seedGeneric(k, n) {
    for (let i = 0; i < n; i++) addP({ dept: k, name: NAMES[ni++ % NAMES.length], age: 20 + ((ni * 7) % 50) + (ni % 2 ? " M" : " F"), c: GEN[k][0], bn: GEN[k][1], prio: (k === "CARD" || k === "PAED") && i % 3 === 0 ? "prio" : "routine", note: "" });
  }
  const MEDQ = [
    ["Abdul Karim", "58 M", "Chest discomfort on exertion, 3 days", "হাঁটলে বুকে চাপ, ৩ দিন", "prio", "Diabetic for 6 years (self-reported). Warning signs: none reported."],
    ["Rahima Begum", "34 F", "Fever and body ache, 2–3 days", "জ্বর ও শরীর ব্যথা, ২–৩ দিন", "routine", "No warning signs. Took paracetamol at home."],
    ["Md. Sohel", "26 M", "Fever for more than a week", "এক সপ্তাহের বেশি জ্বর", "prio", "Moved up: prolonged fever. Consider dengue / typhoid tests."],
    ["Nasrin Akter", "45 F", "Follow-up: blood pressure", "ফলো-আপ: রক্তচাপ", "routine", "Last visit 4 weeks ago. Booked via USSD."],
    ["Jahangir Alam", "62 M", "Cough and breathlessness, 1 week", "কাশি ও শ্বাসকষ্ট, ১ সপ্তাহ", "prio", "Smoker (self-reported). Not breathless at rest."],
    ["Shirin Sultana", "29 F", "Abdominal pain, 2 days", "পেটে ব্যথা, ২ দিন", "routine", "Booked from Feni; travelling."],
    ["Abdur Rob", "51 M", "Headache and dizziness", "মাথাব্যথা ও মাথা ঘোরা", "routine", ""],
    ["Kulsum Bibi", "67 F", "Joint pain and weakness", "জোড়ায় ব্যথা ও দুর্বলতা", "routine", ""],
    ["Hasan Mahmud", "38 M", "Burning urine, 3 days", "প্রস্রাবে জ্বালা, ৩ দিন", "routine", ""],
    ["Ruma Das", "24 F", "Fever and vomiting", "জ্বর ও বমি", "routine", ""]
  ];
  MEDQ.forEach(([name, age, c, bn, prio, note], i) => addP({ dept: "MED", name, age, c, bn, prio, note, checked: i < 6 || i === 8 }));
  [["CARD", 7], ["PAED", 9], ["GYN", 5], ["ORTH", 4], ["DERM", 3], ["ENT", 4], ["SURG", 3], ["LAB", 6], ["PHARM", 5]].forEach(([k, n]) => seedGeneric(k, n));
  S.emerg.push({ at: S.now - 22, src: "Kiosk", who: "Male, 60s", text: "Chest pain spreading to left arm, sweating", ack: "Nurse Shirin Akter", ackAt: S.now - 21 });
  S.audit.push({ at: S.now - 21, who: "Nurse Shirin Akter", what: "Acknowledged emergency alert (Kiosk, male 60s)", why: "Sent to Emergency resuscitation bay" });

  /* ---------------- queue engine ---------------- */
  const rank = p => (p.prio === "prio" ? 0 : 1);
  // place in line: priority first, then booking time; a traveller who hasn't checked in is slotted at their earliest arrival
  const slotTime = p => (p.notBefore && !p.checked ? Math.max(p.at, p.notBefore) : p.at);
  // still travelling (not checked in, not due yet) -> after the patients already here, until they check in
  const away = p => (p.notBefore && !p.checked && p.notBefore > S.now ? 1 : 0);
  function order(k) { return P.filter(p => p.dept === k && p.status === "waiting").sort((a, b) => away(a) - away(b) || rank(a) - rank(b) || slotTime(a) - slotTime(b) || a.seq - b.seq); }
  const avail = k => D[k].docs.filter(x => x.a);

  function startNext(k, doc, silent) {
    const q = order(k).filter(p => p.checked);
    const p = q[0]; if (!p) { doc.cur = null; return null; }
    p.status = "consult"; p.doc = doc.n; doc.cur = p; doc.left = D[k].consult;
    if (!silent) sms(p, t(`Token ${p.tok}: it's your turn now. Please go to ${dname(k)}, room ${D[k].room}.`, `টোকেন ${p.tok}: এখন আপনার পালা। ${dname(k)}, রুম ${D[k].room}-এ যান।`), true);
    if (p.you) youChanged();
    return p;
  }
  function finish(k, doc) {
    const p = doc.cur; if (!p) return;
    p.status = "done"; doc.cur = null;
    if (k === "MED") { const i = D.MED.docs.indexOf(doc); S.seen[i] = (S.seen[i] || 0) + 1; }
    if (p.you) onYouDone(p);
  }
  // ETA (minutes from midnight) for the start of a waiting patient's consultation
  function eta(p) {
    const d = D[p.dept], act = avail(p.dept);
    if (!act.length) return null;
    const q = order(p.dept), i = q.indexOf(p);
    const busy = act.map(x => (x.cur ? x.left : 0)).sort((a, b) => a - b);
    const slot = i % act.length, round = Math.floor(i / act.length);
    const e = S.now + d.delay + busy[slot] + round * d.consult;
    return p.notBefore && !p.checked ? Math.max(e, p.notBefore) : e;
  }
  const RATE = { MED: 21, CARD: 7, PAED: 14, GYN: 5, ORTH: 4, DERM: 5, ENT: 4, SURG: 4, LAB: 6, PHARM: 8 }; // new arrivals per hour (sample)
  const acc = {};
  function arrivals(min) {
    for (const k in RATE) {
      acc[k] = (acc[k] || 0) + (min * RATE[k]) / 60;
      while (acc[k] >= 1) { acc[k] -= 1; seedGeneric(k, 1); P[P.length - 1].checked = seq % 4 !== 0; }
    }
  }
  // booked patients turn up as their window approaches; a few never do (token-expiry rule)
  function checkIns() {
    P.forEach(p => {
      if (p.status !== "waiting" || p.checked || p.you) return;
      const e = eta(p); if (e == null) return;
      if (p.seq % 9 !== 0 && e - S.now <= 20) p.checked = true;
      else if (p.seq % 9 === 0 && S.now > (p.due = p.due || e + 60)) {
        p.status = "expired"; S.noShow++;
        sms(p, t(`Token ${p.tok} expired (no check-in). Rebook free by app, USSD *123# or kiosk.`, `টোকেন ${p.tok} বাতিল (চেক-ইন হয়নি)। অ্যাপ, USSD *১২৩# বা কিয়স্কে বিনামূল্যে আবার বুক করুন।`));
      }
    });
  }
  function advance(min) {
    S.now += min;
    arrivals(min); checkIns();
    for (const k in D) {
      const d = D[k]; let m = min;
      const used = Math.min(d.delay, m); d.delay -= used; m -= used;
      if (m <= 0) continue;
      avail(k).forEach(doc => {
        let r = m;
        while (r > 0) {
          if (!doc.cur && !startNext(k, doc)) break;
          const u = Math.min(doc.left, r); doc.left -= u; r -= u;
          if (doc.left <= 0) finish(k, doc);
        }
        if (!doc.cur) startNext(k, doc);
      });
    }
    youTick();
    nearAlerts();
    renderAll();
  }
  // "5 ahead" reminders + check-in reminders
  function nearAlerts() {
    for (const k in D) order(k).forEach((p, i) => {
      if (i === 4 && !p.sent5) { p.sent5 = true; sms(p, t(`Token ${p.tok}: 5 patients ahead. Please come to ${dname(k)}, room ${D[k].room}.`, `টোকেন ${p.tok}: আপনার আগে আর ৫ জন। ${dname(k)}, রুম ${D[k].room}-এ আসুন।`)); }
    });
  }
  function setDelay(k, min, who) {
    D[k].delay += min;
    const q = order(k);
    q.forEach(p => { if (p.you) sms(p, t(`Sorry, the doctor has been called to an emergency. Token ${p.tok}: your new window is ${winText(p)}. No need to leave early.`, `দুঃখিত, ডাক্তার জরুরি কাজে আটকে আছেন। টোকেন ${p.tok}: নতুন সময় ${winText(p)}। আগে রওনা দেওয়ার দরকার নেই।`)); });
    smsBulk(q.filter(p => !p.you).length, t(`${dname(k)} running ${min} min late. New windows sent.`, `${dname(k)} ${N(min)} মিনিট দেরিতে চলছে। নতুন সময় পাঠানো হয়েছে।`));
    S.audit.unshift({ at: S.now, who, what: t(`${dname(k)}: +${min} min delay`, `${dname(k)}: +${N(min)} মিনিট দেরি`), why: t("Doctor called to an emergency", "ডাক্তার জরুরি কাজে") });
    renderAll();
  }
  function setAvail(k, doc, on, who) {
    doc.a = on;
    if (!on && doc.cur) { const p = doc.cur; p.status = "waiting"; doc.cur = null; }
    const q = order(k);
    q.forEach(p => { if (p.you) sms(p, t(`Token ${p.tok}: doctor availability changed. Your new window is ${winText(p)}.`, `টোকেন ${p.tok}: ডাক্তারের উপস্থিতি বদলেছে। নতুন সময় ${winText(p)}।`)); });
    smsBulk(q.filter(p => !p.you).length, t(`${dname(k)}: ${doc.n} ${on ? "back" : "unavailable"}. Windows recalculated.`, `${dname(k)}: ${doc.n} ${on ? "ফিরেছেন" : "অনুপস্থিত"}। সময় নতুন করে হিসাব হয়েছে।`));
    S.audit.unshift({ at: S.now, who, what: t(`${doc.n} marked ${on ? "available" : "unavailable"}`, `${doc.n} ${on ? "উপস্থিত" : "অনুপস্থিত"} চিহ্নিত`), why: on ? "" : t("Called away", "অন্য কাজে ডাকা হয়েছে") });
    renderAll();
  }
  // first patients are already with the doctors
  Object.keys(D).forEach(k => D[k].docs.forEach(doc => startNext(k, doc, true)));
  function winText(p) { const e = eta(p); if (e == null) return t("to be confirmed", "পরে জানানো হবে"); const s = round5(e); return fmt(s) + "–" + fmt(s + 15); }

  /* ---------------- SMS outbox ---------------- */
  function sms(p, text, quiet) {
    S.sms.unshift({ at: S.now, to: p.you ? t("You", "আপনি") + " · " + p.tok : p.fam ? t("Family", "পরিবার") + " · " + p.tok : p.tok, text });
    if (p.you) { S.you.lastSms = text; flashSms(); }
  }
  function smsBulk(n, text) { if (n > 0) S.sms.unshift({ at: S.now, to: t(`${n} patients`, `${N(n)} জন রোগী`), text }); }

  /* ---------------- language ---------------- */
  function applyLang() {
    document.body.classList.toggle("bn", lang === "bn");
    document.documentElement.lang = lang;
    $$("[data-en]").forEach(el => { el.textContent = el.dataset[lang]; });
    $("#langBtn").textContent = lang === "en" ? "বাংলা" : "English";
    renderFam(); renderAll(); if (lastTriage) renderTriage(lastTriage); renderRoute(); renderMap(); renderReferral(); ussdRender();
  }
  $("#langBtn").addEventListener("click", () => { lang = lang === "en" ? "bn" : "en"; applyLang(); });

  function toast(msg) {
    const el = $("#toast"); el.textContent = msg; el.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("show"), 3400);
  }
  function showTab(v) {
    $$(".tab").forEach(x => x.classList.toggle("active", x.dataset.view === v));
    $$(".view").forEach(x => x.classList.toggle("active", x.id === "view-" + v));
    window.scrollTo({ top: 0 });
  }
  $$(".tab").forEach(b => b.addEventListener("click", () => { showTab(b.dataset.view); if (b.dataset.view === "map") renderMap(); if (b.dataset.view === "referral") renderReferral(); }));

  /* ---------------- triage (demo keyword highlighting) ---------------- */
  const LEX = [
    { id: "chest", en: "Chest pain", bn: "বুকে ব্যথা", k: ["বুকে ব্যথা", "বুক ব্যথা", "বুকে চাপ", "বুকে", "chest"], dept: "CARD", w: 3 },
    { id: "breath", en: "Breathing difficulty", bn: "শ্বাসকষ্ট", k: ["শ্বাস", "দম", "breath"], dept: "MED", w: 2 },
    { id: "fever", en: "Fever", bn: "জ্বর", k: ["জ্বর", "fever"], dept: "MED", w: 1 },
    { id: "cough", en: "Cough", bn: "কাশি", k: ["কাশি", "cough"], dept: "MED", w: 1 },
    { id: "stomach", en: "Abdominal pain", bn: "পেটে ব্যথা", k: ["পেট", "stomach", "abdominal"], dept: "MED", w: 1 },
    { id: "child", en: "Child patient", bn: "শিশু রোগী", k: ["শিশু", "বাচ্চা", "ছেলের", "মেয়ের", "child", "baby", "son", "daughter"], dept: "PAED", w: 4 },
    { id: "preg", en: "Pregnancy", bn: "গর্ভাবস্থা", k: ["গর্ভ", "প্রেগন্যান্ট", "pregnan"], dept: "GYN", w: 4 },
    { id: "joint", en: "Bone / joint pain", bn: "হাড়/জোড়ায় ব্যথা", k: ["হাঁটু", "জোড়", "হাড়", "কোমর", "knee", "joint", "back pain"], dept: "ORTH", w: 2 },
    { id: "skin", en: "Skin problem", bn: "চর্মরোগ", k: ["চুলকানি", "চর্ম", "ফুসকুড়ি", "rash", "itch", "skin"], dept: "DERM", w: 2 },
    { id: "ent", en: "Ear / nose / throat", bn: "নাক/কান/গলা", k: ["কান", "গলা", "নাক", "ear", "throat"], dept: "ENT", w: 2 },
    { id: "surg", en: "Lump / wound / hernia", bn: "চাকা / ক্ষত / হার্নিয়া", k: ["চাকা", "ফোঁড়া", "ক্ষত", "হার্নিয়া", "অপারেশন", "lump", "wound", "hernia", "abscess"], dept: "SURG", w: 3 },
    { id: "faint", en: "Fainting", bn: "অজ্ঞান হওয়া", k: ["অজ্ঞান", "faint", "unconscious", "passed out"], danger: true },
    { id: "bleed", en: "Heavy bleeding", bn: "অতিরিক্ত রক্তপাত", k: ["রক্তপাত", "রক্ত যাচ্ছে", "bleeding"], danger: true },
    { id: "seizure", en: "Seizure", bn: "খিঁচুনি", k: ["খিঁচুনি", "seizure", "fits"], danger: true },
    { id: "arm", en: "Pain spreading to arm / sweating", bn: "ব্যথা হাতে ছড়ানো / ঘাম", k: ["হাতে", "চোয়াল", "ঘাম", "arm", "jaw", "sweat"], mod: true },
    { id: "long", en: "More than a week", bn: "এক সপ্তাহের বেশি", k: ["সপ্তাহ", "week", "১০ দিন", "দশ দিন"], mod: true }
  ];
  function analyse(text) {
    const low = (text + (member.age < 12 ? " child" : "")).toLowerCase();
    const hit = LEX.filter(x => x.k.some(k => low.includes(k.toLowerCase())));
    const has = id => hit.some(x => x.id === id);
    const symptoms = hit.filter(x => !x.mod && !x.danger);
    const warnings = hit.filter(x => x.danger).map(x => ({ en: x.en, bn: x.bn }));
    if (has("chest") && has("breath")) warnings.push({ en: "Chest pain together with breathing difficulty", bn: "বুকে ব্যথার সাথে শ্বাসকষ্ট" });
    if (has("chest") && has("arm")) warnings.push({ en: "Chest pain spreading to arm / jaw, or sweating", bn: "বুকের ব্যথা হাতে/চোয়ালে ছড়ানো বা ঘাম" });
    const score = {};
    symptoms.forEach(x => { score[x.dept] = (score[x.dept] || 0) + x.w; });
    const ranked = Object.entries(score).sort((a, b) => b[1] - a[1]);
    let dept = ranked.length ? ranked[0][0] : "MED";
    let certainty, cnote;
    if (!symptoms.length) { certainty = "low"; cnote = t("No symptom recognised. The check-in desk will route you in person.", "কোনো উপসর্গ শনাক্ত হয়নি। চেক-ইন ডেস্ক সরাসরি বিভাগ ঠিক করবে।"); }
    else if (ranked.length > 1 && ranked[0][1] - ranked[1][1] <= 1) { certainty = "medium"; cnote = t(`Could also fit ${dname(ranked[1][0])}. The check-in desk confirms.`, `${dname(ranked[1][0])}-ও হতে পারে। চেক-ইন ডেস্ক নিশ্চিত করবে।`); }
    else { certainty = "high"; cnote = t("Symptoms point clearly to one department.", "উপসর্গগুলো স্পষ্টভাবে একটি বিভাগ নির্দেশ করে।"); }
    let prio = ["CARD", "PAED", "GYN"].includes(dept) ? "prio" : "routine";
    let reason;
    if (has("fever") && has("long")) { prio = "prio"; }
    const elderly = member.age >= 75;
    if (elderly) prio = "prio";
    const symList = symptoms.map(x => t(x.en, x.bn).toLowerCase()).join(", ");
    reason = symptoms.length
      ? t(`Detected ${symList}${has("long") ? " lasting more than a week" : ""}, which ${dname(dept)} handles${prio === "prio" ? "; moved up the queue" : ""}.`,
          `${symList}${has("long") ? " (এক সপ্তাহের বেশি)" : ""} শনাক্ত হয়েছে, যা ${dname(dept)} দেখে${prio === "prio" ? "; লাইনে এগিয়ে দেওয়া হয়েছে" : ""}।`)
      : t("Sent to general Medicine OPD by default.", "সাধারণভাবে মেডিসিন বহির্বিভাগে পাঠানো হয়েছে।");
    if (elderly) reason += t(" Patient is 75 or older, so moved up the queue.", " রোগীর বয়স ৭৫ বা বেশি, তাই লাইনে এগিয়ে দেওয়া হয়েছে।");
    if (member.age < 12) reason += t(` Patient is a child (${member.age}), so seen in Paediatrics.`, ` রোগী শিশু (${bnNum(member.age)} বছর), তাই শিশু বিভাগে।`);
    return { text, symptoms, warnings, dept, prio, certainty, cnote, reason };
  }
  let lastTriage = null, dangerTicked = [];
  function renderTriage(r) {
    const certL = { high: t("High", "বেশি"), medium: t("Medium", "মাঝারি"), low: t("Low", "কম") }[r.certainty];
    $("#triageOut").innerHTML = `
      <div class="tri">
        <div class="tri-row"><span class="tri-l">${t("Detected symptoms", "শনাক্ত উপসর্গ")}</span>
          <div class="tri-chips">${r.symptoms.length ? r.symptoms.map(x => `<i>${t(x.en, x.bn)}</i>`).join("") : `<em>${t("None recognised", "শনাক্ত হয়নি")}</em>`}</div></div>
        <div class="tri-row"><span class="tri-l">${t("Warning signs", "বিপদ-সংকেত")}</span>
          <div class="tri-chips">${r.warnings.length ? r.warnings.map(x => `<i class="w">${t(x.en, x.bn)}</i>`).join("") : `<em>${t("None found in your words. Please answer the check below.", "আপনার লেখায় নেই। নিচের প্রশ্নের উত্তর দিন।")}</em>`}</div></div>
        ${r.warnings.length ? "" : `
        <div class="tri-row"><span class="tri-l">${t("Suggested department", "প্রস্তাবিত বিভাগ")}</span><b>${dname(r.dept)}</b></div>
        <div class="tri-row"><span class="tri-l">${t("Why", "কেন")}</span><span>${r.reason}</span></div>
        <div class="tri-row"><span class="tri-l">${t("Certainty of routing", "বিভাগ নির্ধারণের নিশ্চয়তা")}</span><span><b class="cert ${r.certainty}">${certL}</b> · ${r.cnote}</span></div>
        <p class="tri-note">${t("Certainty is about which department fits, never about whether it is safe to wait.", "নিশ্চয়তা শুধু কোন বিভাগ মানানসই তা নিয়ে, অপেক্ষা করা নিরাপদ কি না তা নিয়ে কখনো নয়।")}</p>`}
      </div>`;
  }
  $$(".ex").forEach(b => b.addEventListener("click", () => { $("#symText").value = b.textContent; }));
  $("#analyse").addEventListener("click", () => {
    const txt = $("#symText").value.trim();
    if (!txt) return toast(t("Please describe the problem first.", "আগে সমস্যাটি লিখুন।"));
    lastTriage = analyse(txt); renderTriage(lastTriage);
    $("#triageOut").classList.remove("hidden");
    if (lastTriage.warnings.length) {
      $("#dangerCheck").classList.add("hidden");
      setTimeout(() => goEmergency(lastTriage.warnings, "App"), 900);
    } else {
      $("#dangerCheck").classList.remove("hidden");
      $$("#dangerList input").forEach(i => (i.checked = false)); $("#toResult").disabled = true;
    }
  });
  $("#dangerList").addEventListener("change", e => {
    const box = e.target; if (box.tagName !== "INPUT") return;
    if (box.value === "none" && box.checked) $$("#dangerList input").forEach(i => { if (i !== box) i.checked = false; });
    if (box.value !== "none" && box.checked) $("#noneBox").checked = false;
    dangerTicked = $$("#dangerList input:checked").map(i => i.value).filter(v => v !== "none");
    $("#toResult").disabled = !$$("#dangerList input:checked").length;
  });
  $("#toResult").addEventListener("click", () => {
    if (dangerTicked.length) {
      const L = { faint: ["Fainting", "অজ্ঞান হওয়া"], bleed: ["Heavy bleeding", "অতিরিক্ত রক্তপাত"], chestarm: ["Chest pain spreading", "বুকের ব্যথা ছড়ানো"], breath: ["Severe breathlessness", "তীব্র শ্বাসকষ্ট"], seizure: ["Seizure", "খিঁচুনি"] };
      return goEmergency(dangerTicked.map(v => ({ en: L[v][0], bn: L[v][1] })), "App");
    }
    goStep(3);
  });

  function goEmergency(warnings, src) {
    const e = { at: S.now, src, who: `${member.name} (${member.en}, ${member.age})`, text: warnings.map(w => w.en).join("; ") + (lastTriage ? ` — “${lastTriage.text}”` : ""), ack: null };
    S.emerg.unshift(e); S._yourEmerg = e;
    $("#emergWhy").innerHTML = `<b>${t("Warning signs", "বিপদ-সংকেত")}:</b> ${warnings.map(w => t(w.en, w.bn)).join(", ")}`;
    $("#emergAlertLine").textContent = t(`Triage staff at the Emergency gate were alerted at ${fmt(S.now)} and will assess you on arrival.`, `${fmt(S.now)}-এ জরুরি বিভাগের গেটের ট্রায়াজ কর্মীদের জানানো হয়েছে; পৌঁছালেই আপনাকে দেখবেন।`);
    goStep("E"); renderAll();
  }
  $("#emergMap").addEventListener("click", () => { mapDest = "EMER"; renderMap(); showTab("map"); });

  function renderRoute() {
    if (!lastTriage) return;
    const r = lastTriage, d = D[r.dept];
    $("#routeCard").innerHTML = `
      <div class="result ${r.prio === "prio" ? "prio" : ""}">
        <div class="result-level">${r.prio === "prio" ? t("PRIORITY", "অগ্রাধিকার") : t("ROUTINE", "সাধারণ")}</div>
        <div class="result-dept">${d.en}</div><div class="result-dept-bn">${d.bn}</div>
        <div class="result-room">${t("Block", "ভবন")} ${d.block} · ${floorName(d.floor)} · ${t("Room", "রুম")} ${d.room}</div>
      </div>
      <div class="why"><div class="why-h">${t("Why this department", "কেন এই বিভাগ")}</div><p>${r.reason}</p></div>
      <div class="why"><div class="why-h">${t("Queue now", "এখন লাইনে")}</div><p>${t(`${order(r.dept).length} waiting · ${avail(r.dept).length} doctor(s) available`, `${N(order(r.dept).length)} জন অপেক্ষায় · ${N(avail(r.dept).length)} জন ডাক্তার আছেন`)}</p></div>`;
  }

  /* ---------------- patient flow ---------------- */
  function goStep(n) {
    $$(".pstep").forEach(s => s.classList.toggle("active", s.dataset.step === String(n)));
    $("#pScreen").scrollTop = 0;
    if (String(n) === "1") resetPatient();
    if (String(n) === "3") { renderRoute(); renderCrowd(); }
  }
  $$("[data-next]").forEach(b => b.addEventListener("click", () => goStep(b.dataset.next)));
  $$(".seg").forEach(seg => seg.addEventListener("click", e => {
    if (e.target.tagName !== "BUTTON") return;
    $$("button", seg).forEach(x => x.classList.toggle("on", x === e.target));
  }));
  function resetPatient() {
    $("#triageOut").classList.add("hidden"); $("#dangerCheck").classList.add("hidden");
    lastTriage = null; dangerTicked = [];
  }

  $("#getToken").addEventListener("click", () => {
    const r = lastTriage || analyse("জ্বর");
    if (S.you) [S.you.opd, S.you.cur].forEach(x => { if (x) { x.you = false; x.fam = true; } });
    const p = addP({ dept: r.dept, name: member.name + " (" + t(member.en, member.bn) + ")", age: String(member.age), member: member.id, c: r.symptoms.map(x => x.en).join(", ") || "Not specified", bn: r.text, prio: r.prio, note: t("Booked in the patient-app demo. ", "রোগীর অ্যাপ ডেমোতে বুক করা। ") + r.reason, checked: false, channel: "App", you: true });
    p.notBefore = S.now + +$("#travel").value + 30; // earliest realistic arrival + check-in
    S.you = { cur: p, opd: p, stage: 0, travel: +$("#travel").value, lastSms: "", reportAt: null, follow: null };
    sms(p, t(`QueueLess: token ${p.tok}, ${dname(p.dept)}, room ${D[p.dept].room}. Window ${winText(p)}. Leave home by ${fmt(leaveBy(p))}.`, `QueueLess: টোকেন ${p.tok}, ${dname(p.dept)}, রুম ${D[p.dept].room}। সময় ${winText(p)}। ${fmt(leaveBy(p))}-এর মধ্যে রওনা দিন।`));
    goStep(4); renderAll();
  });
  function leaveBy(p) { const e = eta(p); return Math.max(S.now, (e == null ? S.now + 60 : round5(e)) - S.you.travel - 30); }

  function youChanged() { /* consult started */ }
  function onYouDone(p) {
    const y = S.you;
    if (p.dept !== "LAB" && p.dept !== "PHARM") {
      y.stage = 2;
      const lab = addP({ dept: "LAB", name: p.name, age: "—", c: "CBC blood test + ECG", bn: "সিবিসি রক্ত পরীক্ষা + ইসিজি", prio: "routine", checked: true, channel: "App", you: true });
      y.cur = lab; y.labTok = lab.tok;
      sms(lab, t(`Consultation done. Doctor ordered a CBC blood test. Lab token ${lab.tok}, Block B room B-12. About ${N(order("LAB").length)} ahead.`, `পরামর্শ শেষ। ডাক্তার সিবিসি রক্ত পরীক্ষা দিয়েছেন। ল্যাব টোকেন ${lab.tok}, ব্লক বি রুম B-12।`));
    } else if (p.dept === "LAB") {
      y.stage = 3; y.reportAt = S.now + 30; y.cur = null;
      sms(p, t(`Sample collected. Your report will be ready at ${fmt(y.reportAt)}, counter B-14. We'll text you.`, `নমুনা নেওয়া হয়েছে। রিপোর্ট ${fmt(y.reportAt)}-এ B-14 কাউন্টারে পাওয়া যাবে। SMS পাবেন।`));
    } else if (p.dept === "PHARM") {
      y.stage = 6; y.cur = null; y.follow = t("Follow-up booked: 18 Dec, 10:30–10:45 AM, same department", "ফলো-আপ: ১৮ ডিসেম্বর, সকাল ১০:৩০–১০:৪৫, একই বিভাগে");
      sms(p, t("Medicines collected. " + y.follow + ".", "ওষুধ নেওয়া হয়েছে। " + y.follow + "।"));
    }
  }
  function youTick() {
    const y = S.you; if (!y) return;
    if (y.stage === 0 && y.cur.status === "consult") y.stage = 1;
    if (y.stage === 3 && S.now >= y.reportAt) {
      y.stage = 4;
      const ph = addP({ dept: "PHARM", name: y.opd.name, age: "—", c: "Prescription", bn: "ওষুধ", prio: "routine", checked: true, channel: "App", you: true });
      y.cur = ph; y.pharmTok = ph.tok;
      sms(ph, t(`Report ready and sent to your doctor. Pharmacy token ${ph.tok}, Block C counter 3.`, `রিপোর্ট তৈরি, ডাক্তারের কাছে পাঠানো হয়েছে। ফার্মেসি টোকেন ${ph.tok}, ব্লক সি কাউন্টার ৩।`));
    }
    // check-in reminder
    if (y.stage === 0 && !y.cur.checked) {
      const e = eta(y.cur);
      if (e != null && e - S.now <= 30 && !y.remind) { y.remind = true; sms(y.cur, t(`Token ${y.cur.tok}: please check in at the gate kiosk now (QR scan).`, `টোকেন ${y.cur.tok}: এখনই গেটের কিয়স্কে চেক-ইন করুন (QR স্ক্যান)।`)); }
    }
  }
  function flashSms() { const s = $("#smsBox"); if (!s) return; s.classList.add("flash"); setTimeout(() => s.classList.remove("flash"), 900); }

  function renderToken() {
    const y = S.you, box = $("#tokenArea"); if (!y || !box) return;
    const p = y.cur || y.opd, d = D[p.dept];
    let main;
    if (y.stage === 0 || (y.cur && y.cur.status === "waiting")) {
      const q = order(p.dept), ahead = q.indexOf(p), e = eta(p);
      const s = e == null ? null : round5(e);
      main = `
        <div class="ticket">
          <div class="ticket-top"><div><div class="t-label">${t("Token", "টোকেন")}</div><div class="t-num">${p.tok}</div></div><div class="qr" id="qr"></div></div>
          <div class="t-dept">${dname(p.dept)} · ${t("Room", "রুম")} ${d.room}</div>
          <div class="t-window"><div class="t-label">${t("Be at the room between", "এই সময়ের মধ্যে রুমে থাকুন")}</div>
            <div class="t-time">${s == null ? t("Doctor unavailable, new time by SMS", "ডাক্তার নেই, নতুন সময় SMS-এ") : fmt(s) + " – " + fmt(s + 15)}</div></div>
          <div class="t-progress"><div class="bar"><span style="width:${Math.max(6, 100 - ahead * 7)}%"></span></div>
            <div class="t-ahead"><b>${N(ahead)}</b> ${t("patients ahead of you", "জন আপনার আগে")} · <span class="chip-st ${p.checked ? "ok" : ""}">${p.checked ? t("Checked in", "চেক-ইন হয়েছে") : t("Not checked in", "চেক-ইন হয়নি")}</span></div></div>
        </div>`;
      if (y.stage === 0 && s != null) {
        const leave = s - y.travel - 30;
        main += `
        <div class="travel">
          <div class="tr-h">🚌 ${t("Travel-aware plan", "যাত্রা পরিকল্পনা")} · ${$("#travel").selectedOptions[0].text.split(" (")[0]}</div>
          <div class="tr-row"><span>${t("Leave home by", "বাড়ি থেকে রওনা দিন")}</span><b>${leave <= S.now ? t("now", "এখনই") : fmt(leave)}</b></div>
          <div class="tr-row"><span>${t("Check in at the gate kiosk by", "গেটের কিয়স্কে চেক-ইন করুন")}</span><b>${fmt(s - 15)}</b></div>
          <ul class="rules">
            <li>${t("If the doctor runs late, your window moves and you get an SMS. You keep your place.", "ডাক্তার দেরি করলে সময় বদলাবে, SMS পাবেন। আপনার জায়গা থাকবে।")}</li>
            <li>${t(`Not checked in by ${fmt(s)}? Your token moves back once, by 10 places.`, `${fmt(s)}-এর মধ্যে চেক-ইন না করলে টোকেন একবার ১০ জন পিছিয়ে যাবে।`)}</li>
            <li>${t(`Not checked in by ${fmt(s + 60)}? The token expires; you can rebook free by app, USSD or kiosk.`, `${fmt(s + 60)}-এর মধ্যে চেক-ইন না করলে টোকেন বাতিল; অ্যাপ, USSD বা কিয়স্কে বিনামূল্যে আবার বুক করুন।`)}</li>
          </ul>
        </div>`;
      }
    } else if (y.cur && y.cur.status === "consult") {
      main = `<div class="ticket now-t"><div class="t-label">${t("Now", "এখন")}</div><div class="t-num">${y.cur.tok}</div><div class="t-time">${t(`Go in: ${dname(y.cur.dept)}, room ${D[y.cur.dept].room}`, `ভেতরে যান: ${dname(y.cur.dept)}, রুম ${D[y.cur.dept].room}`)}</div></div>`;
    } else if (y.stage === 3) {
      main = `<div class="ticket"><div class="t-label">${t("Lab report", "ল্যাব রিপোর্ট")}</div><div class="t-time">${t(`Ready at ${fmt(y.reportAt)} · counter B-14`, `${fmt(y.reportAt)}-এ প্রস্তুত · কাউন্টার B-14`)}</div><div class="t-dept">${t("Wait anywhere; we'll text you.", "যেকোনো জায়গায় অপেক্ষা করুন; SMS পাবেন।")}</div></div>`;
    } else {
      main = `<div class="ticket done-t"><div class="t-label">${t("Visit complete", "চিকিৎসা-যাত্রা সম্পন্ন")}</div><div class="t-time">${y.follow || ""}</div></div>`;
    }
    const fam = P.filter(x => x.fam && (x.status === "waiting" || x.status === "consult"));
    if (fam.length) main += `<div class="famtok"><div class="j-h">${t("Other family tokens", "পরিবারের অন্য টোকেন")}</div>${fam.map(x => `<div><b>${x.tok}</b> ${esc(x.name)}<em>${dname(x.dept)} · ${x.status === "consult" ? t("with doctor now", "এখন ডাক্তারের কাছে") : winText(x)}</em></div>`).join("")}</div>`;
    box.innerHTML = main;
    if ($("#qr")) drawQR(p.tok, $("#qr"));
    $("#smsText").textContent = y.lastSms;
    // journey
    const st = [
      [t("OPD token", "বহির্বিভাগ টোকেন"), y.opd.tok],
      [t("Consultation", "ডাক্তার দেখানো"), dname(y.opd.dept)],
      [t("Laboratory", "ল্যাবরেটরি"), y.labTok || t("if ordered", "প্রয়োজনে")],
      [t("Report collection", "রিপোর্ট সংগ্রহ"), y.reportAt ? fmt(y.reportAt) + " · B-14" : "B-14"],
      [t("Pharmacy", "ফার্মেসি"), y.pharmTok || "C-3"],
      [t("Follow-up", "ফলো-আপ"), y.follow ? t("18 Dec booked", "১৮ ডিসেম্বর") : "—"]
    ];
    $("#journey").innerHTML = `<div class="j-h">${t("My hospital journey", "আমার হাসপাতাল-যাত্রা")}</div>` +
      st.map((s, i) => `<div class="j-step ${i < y.stage ? "done" : i === y.stage ? "cur" : ""}"><i>${i < y.stage ? "✓" : N(i + 1)}</i><div><b>${s[0]}</b><span>${s[1]}</span></div></div>`).join("");
    const atOpd = y.stage === 0;
    $("#checkIn").disabled = !(atOpd && !y.opd.checked);
    $("#simDelay").disabled = !(y.cur && y.cur.status === "waiting");
  }
  function drawQR(seed, el) {
    const q = el || $("#qr"); if (!q) return; q.innerHTML = "";
    let h = 0; for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    for (let i = 0; i < 121; i++) {
      const x = i % 11, y = Math.floor(i / 11);
      const finder = (x < 3 && y < 3) || (x > 7 && y < 3) || (x < 3 && y > 7);
      h = (h * 1103515245 + 12345) >>> 0;
      const on = finder ? !((x === 1 || x === 9) && y === 1) && !(x === 1 && y === 9) : (h >> 16) & 1;
      const c = document.createElement("i"); if (!on) c.className = "w"; q.appendChild(c);
    }
  }
  $("#simAdvance").addEventListener("click", () => advance(10));
  $("#simDelay").addEventListener("click", () => { if (S.you && S.you.cur) setDelay(S.you.cur.dept, 20, t("Dr. (demo)", "ডাক্তার (ডেমো)")); toast(t("Doctor delayed 20 min: every later window shifted and SMS sent.", "ডাক্তার ২০ মিনিট দেরি: পরের সব সময় বদলানো হয়েছে ও SMS গেছে।")); });
  $("#checkIn").addEventListener("click", () => {
    const y = S.you; if (!y) return; y.opd.checked = true;
    S.audit.unshift({ at: S.now, who: "Gate kiosk 2", what: t(`${y.opd.tok} checked in (QR)`, `${y.opd.tok} চেক-ইন (QR)`), why: "" });
    sms(y.opd, t(`Checked in. Token ${y.opd.tok}, window ${winText(y.opd)}. Please wait near room ${D[y.opd.dept].room}.`, `চেক-ইন সম্পন্ন। টোকেন ${y.opd.tok}, সময় ${winText(y.opd)}। রুম ${D[y.opd.dept].room}-এর কাছে অপেক্ষা করুন।`));
    renderAll();
  });
  $("#findRoom").addEventListener("click", () => { const y = S.you; mapDest = y && y.cur ? y.cur.dept : y ? (y.stage === 3 ? "REPORT" : y.opd.dept) : "MED"; renderMap(); showTab("map"); });

  /* ---------------- USSD simulator ---------------- */
  const H = ["Chittagong Medical College", "Dhaka Medical College", "Cumilla Sadar Hospital"];
  const ussd = { state: "idle", buf: "", data: {} };
  const UD = ["CARD", "MED", "PAED", "GYN", "MED"];
  const SCREENS = {
    idle: () => "QueueLess BD\n\n*123# ডায়াল করুন\n(Dial *123#)",
    menu: () => "QueueLess BD\n1. সিরিয়াল নিন\n2. আমার টোকেন\n3. টোকেন বাতিল\n0. বের হন",
    hosp: () => "হাসপাতাল বেছে নিন:\n1. চট্টগ্রাম মেডিকেল\n2. ঢাকা মেডিকেল\n3. কুমিল্লা সদর",
    comp: () => "প্রধান সমস্যা:\n1. বুকে ব্যথা/শ্বাসকষ্ট\n2. জ্বর\n3. শিশুর অসুখ\n4. গর্ভকালীন\n5. অন্যান্য",
    danger: () => "এখন কি অজ্ঞান, বেশি\nরক্তপাত বা শ্বাস নিতে\nকষ্ট হচ্ছে?\n1. হ্যাঁ\n2. না",
    confirm: () => `${D[ussd.data.dept].bn}\n${H[ussd.data.h]}\nসময় ${ussd.data.win}\n1. নিশ্চিত করুন\n2. বাতিল`,
    emerg: () => "এখনই জরুরি বিভাগে\nযান বা ৯৯৯-এ কল\nকরুন। জরুরি গেটের\nকর্মীদের জানানো\nহয়েছে।",
    done: () => "ধন্যবাদ!\nআপনার টোকেন SMS-এ\nপাঠানো হচ্ছে...",
    sms: () => `[SMS] QueueLess\nটোকেন ${ussd.data.tok}\n${D[ussd.data.dept].bn}\nরুম ${D[ussd.data.dept].room}\nসময় ${ussd.data.win}`,
    mytok: () => S.you ? `টোকেন ${S.you.opd.tok}\n${D[S.you.opd.dept].bn}\nআপনার আগে ${bnNum(Math.max(0, order(S.you.opd.dept).indexOf(S.you.opd)))} জন` : "কোনো সক্রিয়\nটোকেন নেই।",
    cancel: () => "টোকেন বাতিল করা\nহয়েছে। স্লটটি অন্য\nরোগী পাবেন।\nধন্যবাদ।",
    bye: () => "সেশন শেষ।\n\nQueueLess BD"
  };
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
    else if (s === "comp" && n >= 1 && n <= 5) { ussd.data.dept = UD[n - 1]; ussd.state = "danger"; }
    else if (s === "danger") {
      if (n === 1) { ussd.state = "emerg"; S.emerg.unshift({ at: S.now, src: "USSD", who: "01819-XXXXXX", text: "Reported fainting / bleeding / breathlessness on USSD", ack: null }); renderAll(); }
      else if (n === 2) {
        const p = addP({ dept: ussd.data.dept, name: "USSD caller", age: "—", c: "Booked by feature phone", bn: "ফিচার ফোনে বুক", prio: ["CARD", "PAED", "GYN"].includes(ussd.data.dept) ? "prio" : "routine", checked: false, channel: "USSD" });
        p.status = "hold"; ussd.data.p = p; ussd.data.tok = p.tok;
        const e = eta(Object.assign(p, { status: "waiting" })); p.status = "hold";
        ussd.data.win = e == null ? "পরে জানানো হবে" : bnNum(fmtPlain(round5(e))) + "–" + bnNum(fmtPlain(round5(e) + 15));
        ussd.state = "confirm";
      }
    }
    else if (s === "confirm") {
      if (n === 1) {
        ussd.data.p.status = "waiting";
        S.sms.unshift({ at: S.now, to: ussd.data.tok + " (USSD)", text: `টোকেন ${ussd.data.tok}, ${D[ussd.data.dept].bn}, রুম ${D[ussd.data.dept].room}। সময় ${ussd.data.win}।` });
        ussd.state = "done"; renderAll();
        setTimeout(() => { if (ussd.state === "done") { ussd.state = "sms"; ussdRender(); } }, 1600);
      } else if (n === 2) { ussd.data.p.status = "cancelled"; ussd.state = "bye"; }
    }
    ussdRender();
  }
  function fmtPlain(m) { const h = Math.floor(m / 60) % 24, mm = m % 60; return (h % 12 || 12) + ":" + String(mm).padStart(2, "0"); }
  $$(".fp-keys button").forEach(b => b.addEventListener("click", () => ussdKey(b.dataset.k)));
  $("#ussdAuto").addEventListener("click", () => {
    ussd.state = "idle"; ussd.buf = ""; ussdRender();
    "*123#".split("").forEach((c, i) => setTimeout(() => ussdKey(c), 180 * (i + 1)));
    setTimeout(() => ussdKey("call"), 180 * 7);
  });

  /* ---------------- doctor dashboard ---------------- */
  const ME = D.MED.docs[0];
  const pLabel = p => ({ routine: t("Routine", "সাধারণ"), prio: t("Priority", "অগ্রাধিকার") }[p]);
  function renderDoctor() {
    $("#docEyebrow").textContent = `${dname("MED")} · ${t("Room", "রুম")} ${D.MED.room}`;
    $("#docTitle").textContent = ME.n;
    $("#dSeen").textContent = N(S.seen[0]);
    $("#dWait").textContent = N(order("MED").length);
    $("#dAvail").textContent = ME.a ? "✓" : "✕";
    $("#dAvailL").textContent = ME.a ? t("available", "উপস্থিত") : t("unavailable", "অনুপস্থিত");
    $("#toggleAvail").textContent = ME.a ? t("Mark me unavailable", "আমাকে অনুপস্থিত চিহ্নিত করুন") : t("I'm back: mark available", "ফিরেছি: উপস্থিত চিহ্নিত করুন");
    const cur = ME.cur, nextP = order("MED").filter(p => p.checked)[0];
    $("#nowCard").innerHTML = cur ? `
      <div class="card-h">${t("With you now", "এখন আপনার কাছে")}</div>
      <div class="now-token">${cur.tok}</div>
      <div class="now-name">${esc(cur.name)}</div>
      <div class="now-meta">${cur.age} · <span class="pill ${cur.prio === "prio" ? "p" : "r"}">${pLabel(cur.prio)}</span> · ${cur.channel}</div>
      <div class="now-block"><div class="lbl">${t("Chief complaint (pre-screened)", "প্রধান সমস্যা (প্রাক-যাচাইকৃত)")}</div>${esc(cur.c)}<div class="bn">${esc(cur.bn)}</div></div>
      ${cur.note ? `<div class="now-block"><div class="lbl">${t("Triage notes", "ট্রায়াজ নোট")}</div>${esc(cur.note)}</div>` : ""}
      <button class="btn" id="completeC">${t("Complete consultation", "পরামর্শ শেষ করুন")}</button>`
      : `<div class="card-h">${t("No patient with you", "এখন কোনো রোগী নেই")}</div>
      <p class="now-meta">${ME.a ? (nextP ? t(`Next checked-in patient: ${nextP.tok} · ${nextP.name}`, `পরের চেক-ইন রোগী: ${nextP.tok} · ${nextP.name}`) : t("No checked-in patients waiting.", "চেক-ইন করা কোনো রোগী অপেক্ষায় নেই।")) : t("You are marked unavailable.", "আপনি অনুপস্থিত হিসেবে চিহ্নিত।")}</p>
      <button class="btn" id="startC" ${ME.a && nextP ? "" : "disabled"}>${t("Start consultation", "পরামর্শ শুরু করুন")}</button>`;
    const sc = $("#startC"); if (sc) sc.addEventListener("click", () => { startNext("MED", ME); S.audit.unshift({ at: S.now, who: ME.n, what: t(`Started consultation ${ME.cur.tok}`, `${ME.cur.tok}-এর পরামর্শ শুরু`), why: "" }); renderAll(); });
    const cc = $("#completeC"); if (cc) cc.addEventListener("click", () => { const tok = ME.cur.tok; finish("MED", ME); S.audit.unshift({ at: S.now, who: ME.n, what: t(`Completed consultation ${tok}`, `${tok}-এর পরামর্শ শেষ`), why: "" }); renderAll(); });

    const rows = P.filter(p => p.dept === "MED" && (p.status === "waiting" || p.status === "consult")).sort((a, b) => (a.status === "consult" ? -1 : 0) - (b.status === "consult" ? -1 : 0) || rank(a) - rank(b) || a.seq - b.seq);
    $("#qBody").innerHTML = rows.map(p => {
      const st = p.status === "consult" ? `<span class="st here">${t("With", "সাথে")} ${p.doc.replace("Dr. ", "Dr. ")}</span>`
        : `<span class="st ${p.checked ? "here" : ""}">${p.checked ? t("Checked in", "চেক-ইন") : t("Not arrived", "আসেননি")}</span><div class="st">${t("ETA", "সময়")} ${eta(p) == null ? "—" : fmt(round5(eta(p)))}</div>`;
      return `<tr class="${p.you ? "you" : ""}"><td><b>${p.tok}</b></td><td>${esc(p.name)}<div class="st">${p.age} · ${p.channel}</div></td>
        <td>${esc(p.c)}<div class="bn">${esc(p.bn)}</div></td>
        <td><span class="pill ${p.prio === "prio" ? "p" : "r"}">${pLabel(p.prio)}</span>${p.override ? `<div class="st">✎ ${t("override", "পরিবর্তিত")}</div>` : ""}</td>
        <td>${st}</td>
        <td class="acts">${p.status === "waiting" ? `<button class="mini" data-abs="${p.seq}">${t("Absent", "অনুপস্থিত")}</button><button class="mini" data-pri="${p.seq}">${t("Priority", "অগ্রাধিকার")}</button>` : ""}</td></tr>`;
    }).join("");
    $$("[data-abs]").forEach(b => b.addEventListener("click", () => markAbsent(+b.dataset.abs)));
    $$("[data-pri]").forEach(b => b.addEventListener("click", () => openOverride(+b.dataset.pri)));
    renderAudit();
  }
  $("#toggleAvail").addEventListener("click", () => setAvail("MED", ME, !ME.a, ME.n));
  function markAbsent(id) {
    const p = P.find(x => x.seq === id); if (!p) return;
    p.status = "absent"; S.noShow++;
    sms(p, t(`Token ${p.tok}: you were called but not present. Reply 1 or check in within 60 min to rejoin; otherwise rebook free.`, `টোকেন ${p.tok}: ডাকা হয়েছিল কিন্তু আপনি ছিলেন না। ৬০ মিনিটের মধ্যে চেক-ইন করলে আবার যুক্ত হবেন; নইলে বিনামূল্যে আবার বুক করুন।`));
    S.audit.unshift({ at: S.now, who: ME.n, what: t(`Marked ${p.tok} absent`, `${p.tok} অনুপস্থিত চিহ্নিত`), why: t("Called twice, not present", "দুবার ডাকা হয়েছে, উপস্থিত নেই") });
    renderAll(); toast(t(`${p.tok} marked absent. Everyone behind moves up one place.`, `${p.tok} অনুপস্থিত। পেছনের সবাই এক ধাপ এগোলেন।`));
  }
  function openOverride(id) {
    const p = P.find(x => x.seq === id); if (!p) return;
    $("#modalBox").innerHTML = `
      <h3>${t("Override priority", "অগ্রাধিকার পরিবর্তন")} · ${p.tok}</h3>
      <p class="fine">${esc(p.name)} · ${esc(p.c)}</p>
      <label class="field"><span>${t("New priority", "নতুন অগ্রাধিকার")}</span>
        <select id="ovPri"><option value="prio" ${p.prio === "routine" ? "selected" : ""}>${t("Priority (move up)", "অগ্রাধিকার (এগিয়ে)")}</option><option value="routine" ${p.prio === "prio" ? "selected" : ""}>${t("Routine", "সাধারণ")}</option><option value="emerg">${t("Send to Emergency now", "এখনই জরুরি বিভাগে পাঠান")}</option></select></label>
      <label class="field"><span>${t("Reason (required, saved in the audit trail)", "কারণ (আবশ্যক, অডিট ট্রেইলে সংরক্ষিত)")}</span><input id="ovWhy" type="text" placeholder="${t("e.g. Looks pale and breathless in the waiting area", "যেমন: অপেক্ষার জায়গায় ফ্যাকাশে ও শ্বাসকষ্ট")}"></label>
      <div class="row2"><button class="btn ghost" id="ovCancel">${t("Cancel", "বাতিল")}</button><button class="btn primary" id="ovSave">${t("Save override", "সংরক্ষণ")}</button></div>`;
    $("#modal").classList.remove("hidden");
    $("#ovCancel").onclick = () => $("#modal").classList.add("hidden");
    $("#ovSave").onclick = () => {
      const why = $("#ovWhy").value.trim(); if (!why) { $("#ovWhy").classList.add("err"); return; }
      const v = $("#ovPri").value, before = pLabel(p.prio);
      if (v === "emerg") {
        p.status = "emergency";
        S.emerg.unshift({ at: S.now, src: t("Doctor override", "ডাক্তারের সিদ্ধান্ত"), who: `${p.tok} · ${p.name}`, text: why, ack: null });
        S.audit.unshift({ at: S.now, who: ME.n, what: t(`${p.tok}: sent to Emergency`, `${p.tok}: জরুরি বিভাগে পাঠানো`), why });
      } else {
        p.prio = v; p.override = true;
        S.audit.unshift({ at: S.now, who: ME.n, what: t(`${p.tok}: ${before} → ${pLabel(v)}`, `${p.tok}: ${before} → ${pLabel(v)}`), why });
      }
      $("#modal").classList.add("hidden"); renderAll();
    };
  }
  $("#modal").addEventListener("click", e => { if (e.target.id === "modal") $("#modal").classList.add("hidden"); });
  function renderAudit() {
    $("#audit").innerHTML = S.audit.slice(0, 12).map(a => `<div class="au"><span class="au-t">${fmt(a.at)}</span><div><b>${esc(a.who)}</b> · ${esc(a.what)}${a.why ? `<div class="au-w">${t("Reason", "কারণ")}: ${esc(a.why)}</div>` : ""}</div></div>`).join("") || `<p class="fine">—</p>`;
  }
  function renderEmerg(el, who) {
    el.innerHTML = S.emerg.slice(0, 6).map((e, i) => `
      <div class="alert ${e.ack ? "teal" : "red"}"><b>${fmt(e.at)} · ${esc(e.src)} · ${esc(e.who)}</b>${esc(e.text)}
      ${e.ack ? `<div class="au-w">✓ ${t("Acknowledged by", "গ্রহণ করেছেন")} ${esc(e.ack)} · ${fmt(e.ackAt)}</div>` : `<br><button class="btn" data-ack="${i}">${t("Acknowledge as triage nurse", "ট্রায়াজ নার্স হিসেবে গ্রহণ করুন")}</button>`}</div>`).join("");
    $$("[data-ack]", el).forEach(b => b.addEventListener("click", () => {
      const e = S.emerg[+b.dataset.ack]; e.ack = "Nurse Shirin Akter"; e.ackAt = S.now;
      S.audit.unshift({ at: S.now, who: "Nurse Shirin Akter", what: t(`Acknowledged emergency alert (${e.src})`, `জরুরি সতর্কতা গ্রহণ (${e.src})`), why: t("Assessing at Emergency", "জরুরি বিভাগে দেখা হচ্ছে") });
      renderAll();
    }));
  }

  /* ---------------- admin ---------------- */
  let selDept = "MED";
  function avgWait(k) {
    const q = order(k); if (!q.length) return 0; if (!avail(k).length) return null;
    return Math.round(q.reduce((s, p) => s + (eta(p) - S.now), 0) / q.length);
  }
  function renderAdmin() {
    const waiting = Object.keys(D).reduce((s, k) => s + order(k).length, 0);
    const openE = S.emerg.filter(e => !e.ack).length;
    const ussdN = P.filter(p => p.channel === "USSD").length;
    $("#adminKpis").innerHTML = `
      <div class="kpi big"><b>${N(waiting)}</b><span>${t("waiting right now", "এখন অপেক্ষায়")}</span></div>
      <div class="kpi big"><b>${N(Math.round(ussdN / P.length * 100))}%</b><span>${t("booked by USSD / feature phone", "USSD / ফিচার ফোনে বুক")}</span></div>
      <div class="kpi big ${openE ? "hot" : ""}"><b>${N(openE)}</b><span>${t("emergency alerts open", "খোলা জরুরি সতর্কতা")}</span></div>
      <div class="kpi big"><b>${N(S.noShow)}</b><span>${t("no-shows, slots re-filled", "অনুপস্থিত, স্লট পূরণ")}</span></div>`;
    $("#deptBody").innerHTML = Object.keys(D).map(k => {
      const q = order(k).length, a = avail(k).length, w = avgWait(k);
      const load = !a && q ? 5 : Math.min(5, Math.max(1, Math.ceil((w || 0) / 15)));
      return `<tr class="${k === selDept ? "sel" : ""}" data-d="${k}"><td><b>${dname(k)}</b></td><td>${N(q)}</td><td>${w == null ? `<span class="hotT">${t("no doctor", "ডাক্তার নেই")}</span>` : N(w) + " " + t("min", "মি.")}</td><td>${N(a)}/${N(D[k].docs.length)}</td><td><i class="loadbar l${load}" style="width:${load * 20}%"></i></td></tr>`;
    }).join("");
    $$("#deptBody tr").forEach(r => r.addEventListener("click", () => { selDept = r.dataset.d; renderAdmin(); }));
    const k = selDept, d = D[k], q = order(k);
    const donor = Object.keys(D).filter(x => x !== k && !D[x].service === !d.service && avail(x).filter(y => y !== ME).length && avail(x).length > 1).sort((a, b) => (avgWait(a) || 0) - (avgWait(b) || 0))[0];
    $("#deptDetail").innerHTML = `
      <div class="card-h">${dname(k)} · ${t("Block", "ভবন")} ${d.block} · ${t("Room", "রুম")} ${d.room}</div>
      <div class="dd-docs">${d.docs.map((x, i) => `<div class="dd-doc ${x.a ? "" : "off"}"><span>${x.a ? "🟢" : "⚪"} ${esc(x.n)}</span><em>${x.cur ? t("with", "সাথে") + " " + x.cur.tok : x.a ? t("free", "খালি") : t("unavailable", "অনুপস্থিত")}</em><button class="mini" data-tg="${i}">${x.a ? t("Mark away", "অনুপস্থিত") : t("Mark back", "উপস্থিত")}</button></div>`).join("")}</div>
      <div class="dd-acts">
        <button class="btn ghost warn" id="ddDelay">${t("⏱ +30 min delay", "⏱ +৩০ মিনিট দেরি")}</button>
        ${donor ? `<button class="btn ghost" id="ddMove">${t(`Move a doctor from ${dname(donor)}`, `${dname(donor)} থেকে একজন ডাক্তার আনুন`)}</button>` : ""}
      </div>
      <div class="card-h" style="margin-top:14px">${t("Next in line", "পরবর্তী")}</div>
      <div class="dd-q">${q.slice(0, 6).map(p => `<div class="${p.you ? "you" : ""}"><b>${p.tok}</b> <span class="pill ${p.prio === "prio" ? "p" : "r"}">${pLabel(p.prio)}</span> ${esc(p.name)} <em>${eta(p) == null ? "—" : fmt(round5(eta(p)))}</em></div>`).join("") || `<p class="fine">${t("Nobody waiting.", "কেউ অপেক্ষায় নেই।")}</p>`}</div>`;
    $$("[data-tg]").forEach(b => b.addEventListener("click", () => { const doc = d.docs[+b.dataset.tg]; setAvail(k, doc, !doc.a, "OPD admin"); }));
    $("#ddDelay").addEventListener("click", () => setDelay(k, 30, "OPD admin"));
    const mv = $("#ddMove"); if (mv) mv.addEventListener("click", () => {
      const pool = avail(donor).filter(x => x !== ME);
      const doc = pool.find(x => !x.cur) || pool[0];
      if (doc.cur) { doc.cur.status = "waiting"; doc.cur = null; }
      D[donor].docs.splice(D[donor].docs.indexOf(doc), 1); doc.cur = null; doc.left = 0; d.docs.push(doc);
      S.audit.unshift({ at: S.now, who: "OPD admin", what: t(`Moved ${doc.n}: ${dname(donor)} → ${dname(k)}`, `${doc.n}: ${dname(donor)} → ${dname(k)}`), why: t("Balance waiting times", "অপেক্ষার সময় সমান করতে") });
      smsBulk(order(k).length, t(`${dname(k)}: extra doctor added, windows moved earlier.`, `${dname(k)}: বাড়তি ডাক্তার যুক্ত, সময় এগিয়ে আনা হয়েছে।`));
      renderAll(); toast(t(`${doc.n} moved to ${dname(k)}. Waiting times recalculated.`, `${doc.n} ${dname(k)}-এ সরানো হয়েছে। অপেক্ষার সময় নতুন করে হিসাব।`));
    });
    renderEmerg($("#adminEmerg"));
    $("#outbox").innerHTML = S.sms.slice(0, 8).map(s => `<div class="ob"><span class="au-t">${fmt(s.at)}</span><div><b>→ ${esc(s.to)}</b><div>${esc(s.text)}</div></div></div>`).join("") || `<p class="fine">—</p>`;
  }
  // static heatmap + forecast
  const HD = ["Medicine", "Cardiology", "Paediatrics", "Obs & Gynae", "Orthopaedics", "Dermatology", "ENT"];
  const HOURS = ["8", "9", "10", "11", "12", "1", "2", "3"];
  const LOAD = [[3, 5, 5, 4, 3, 2, 2, 1], [2, 3, 4, 3, 2, 2, 1, 1], [2, 4, 4, 3, 3, 2, 1, 1], [2, 3, 3, 3, 2, 2, 1, 1], [1, 2, 3, 2, 2, 1, 1, 1], [1, 1, 2, 2, 1, 1, 1, 1], [1, 2, 2, 1, 1, 1, 1, 1]];
  $("#heat").innerHTML = `<div></div>` + HOURS.map((h, i) => `<div class="hh">${h}${i < 4 ? "am" : "pm"}</div>`).join("") +
    HD.map((d, i) => `<div class="hl">${d}</div>` + LOAD[i].map(v => `<div class="c l${v}">${[0, 8, 19, 34, 52, 71][v]}</div>`).join("")).join("");
  const FC = [180, 310, 290, 220, 160, 120, 90, 60], max = Math.max(...FC);
  $("#bars").innerHTML = FC.map((v, i) => `<div class="b ${v === max ? "pk" : ""}"><em>${v}</em><i style="height:${(v / max) * 130}px"></i><span>${HOURS[i]}${i < 4 ? "am" : "pm"}</span></div>`).join("");

  /* ---------------- hospital map ---------------- */
  const floorName = f => [t("Ground floor", "নিচতলা"), t("1st floor", "দোতলা"), t("2nd floor", "তিনতলা")][f];
  const PLACES = Object.assign({}, Object.fromEntries(Object.entries(D).map(([k, d]) => [k, { en: d.en, bn: d.bn, block: d.block, floor: d.floor, room: d.room }])), {
    EMER: { en: "Emergency", bn: "জরুরি বিভাগ", block: "E", floor: 0, room: "ER", gate: "E" },
    REG: { en: "Registration & check-in", bn: "নিবন্ধন ও চেক-ইন", block: "R", floor: 0, room: t("Counters 1–6", "কাউন্টার ১–৬") },
    XRAY: { en: "X-ray / Radiology", bn: "এক্স-রে / রেডিওলজি", block: "B", floor: 0, room: "B-20" },
    REPORT: { en: "Report collection", bn: "রিপোর্ট সংগ্রহ", block: "B", floor: 0, room: "B-14" }
  });
  const ENTR = { A: [310, 360], B: [670, 300], C: [690, 440], E: [140, 430], R: [450, 470] };
  const PATHS = {
    A: [[450, 560], [450, 400], [310, 400], [310, 360]], B: [[450, 560], [450, 400], [670, 400], [670, 300]],
    C: [[450, 560], [450, 520], [690, 520], [690, 440]], E: [[140, 572], [140, 480]], R: [[450, 560], [450, 482], [475, 482]]
  };
  const FLOORS = { 0: [["104", "Medicine", "মেডিসিন"], ["106", "Medicine follow-up", "মেডিসিন ফলো-আপ"], ["118", "Paediatrics", "শিশু"], ["120", "Lift & stairs", "লিফট ও সিঁড়ি"]], 1: [["132", "Obs & Gynae", "প্রসূতি"], ["141", "Dermatology", "চর্মরোগ"], ["146", "ENT", "নাক-কান-গলা"], ["152", "General Surgery", "সার্জারি"]], 2: [["205", "Orthopaedics", "অর্থোপেডিক"], ["210", "Cardiology", "হৃদরোগ"], ["214", "ECG room", "ইসিজি রুম"], ["220", "Lift & stairs", "লিফট ও সিঁড়ি"]] };
  let mapDest = "MED";
  function renderMap() {
    const pl = PLACES[mapDest], blk = pl.block;
    $("#destChips").innerHTML = Object.keys(PLACES).map(k => `<button class="${k === mapDest ? "on" : ""} ${k === "EMER" ? "red" : ""}" data-m="${k}">${t(PLACES[k].en, PLACES[k].bn)}</button>`).join("");
    $$("#destChips button").forEach(b => b.addEventListener("click", () => { mapDest = b.dataset.m; renderMap(); }));
    const B = (id, x, y, w, h, en, bn, sub) => `<g class="blk ${id === blk ? "on" : ""} ${id === "E" ? "er" : ""}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/><text x="${x + w / 2}" y="${y + h / 2 - 6}" class="bt">${en}</text><text x="${x + w / 2}" y="${y + h / 2 + 18}" class="bb">${bn}</text>${sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 40}" class="bs">${sub}</text>` : ""}</g>`;
    const path = PATHS[blk].map(p => p.join(",")).join(" ");
    $("#siteMap").innerHTML = `
      <rect x="0" y="0" width="900" height="580" rx="18" class="ground"/>
      <path d="M20 560 H880" class="road"/><text x="770" y="550" class="rl">Panchlaish Road</text>
      ${B("A", 110, 110, 400, 250, "Block A · OPD", "বহির্বিভাগ ভবন", "Ground–2nd floor")}
      ${B("B", 560, 140, 230, 160, "Block B · Lab & X-ray", "ল্যাব ও এক্স-রে")}
      ${B("C", 600, 360, 190, 80, "Block C · Pharmacy", "ফার্মেসি")}
      ${B("E", 30, 380, 220, 100, "Emergency", "জরুরি বিভাগ")}
      ${B("R", 475, 452, 190, 58, "Registration · Kiosks", "নিবন্ধন · কিয়স্ক")}
      <polyline points="${path}" class="route"/>
      <circle cx="${PATHS[blk][PATHS[blk].length - 1][0]}" cy="${PATHS[blk][PATHS[blk].length - 1][1]}" r="11" class="pin"/>
      <g class="gate"><rect x="415" y="556" width="70" height="18" rx="5"/><text x="450" y="569">Main Gate</text></g>
      <g class="gate er"><rect x="100" y="556" width="80" height="18" rx="5"/><text x="140" y="569">ER Gate</text></g>
      <text x="40" y="40" class="you">📍 ${t("You are here: Main Gate", "আপনি এখানে: প্রধান ফটক")}</text>`;
    const steps = blk === "E"
      ? [t("Use the separate Emergency gate on the left (ER Gate), not the main gate.", "প্রধান ফটক নয়, বাঁ দিকের আলাদা জরুরি গেট (ER Gate) দিয়ে ঢুকুন।"), t("The Emergency entrance is straight ahead. Triage staff meet you at the door.", "সামনেই জরুরি বিভাগের প্রবেশপথ। দরজায় ট্রায়াজ কর্মীরা থাকবেন।")]
      : [t("Enter through the Main Gate.", "প্রধান ফটক দিয়ে ঢুকুন।"),
         blk === "R" ? t("Registration hall is straight ahead. Counters 5–6 are for QueueLess check-in: no line.", "সামনেই নিবন্ধন হল। কাউন্টার ৫–৬ QueueLess চেক-ইনের জন্য: লাইন নেই।") : t("Scan your QR at any gate kiosk (counters 5–6) to check in. No need to queue at the ticket counter.", "যেকোনো গেট কিয়স্কে QR স্ক্যান করে চেক-ইন করুন। টিকিট কাউন্টারে লাইন দিতে হবে না।"),
         ...(blk === "A" ? [t("Walk past Registration and turn left to Block A.", "নিবন্ধন হল পেরিয়ে বাঁয়ে Block A-তে যান।"), pl.floor ? t(`Take the lift or stairs to the ${floorName(pl.floor).toLowerCase()}.`, `লিফট বা সিঁড়িতে ${floorName(pl.floor)}-এ উঠুন।`) : t("Stay on the ground floor.", "নিচতলাতেই থাকুন।"), t(`Room ${pl.room} is marked in green on the plan below.`, `রুম ${pl.room} নিচের নকশায় সবুজ রঙে দেখানো।`)] : []),
         ...(blk === "B" ? [t("Walk past Registration and turn right to Block B.", "নিবন্ধন হল পেরিয়ে ডানে Block B-তে যান।"), t(`${pl.en} is at ${pl.room}, ground floor.`, `${pl.bn}: ${pl.room}, নিচতলা।`)] : []),
         ...(blk === "C" ? [t("Follow the path along the front road to Block C, on the right.", "সামনের রাস্তা ধরে ডানে Block C-তে যান।"), t("Show your token at counter 3.", "কাউন্টার ৩-এ টোকেন দেখান।")] : [])];
    const fl = blk === "A" ? `<div class="card-h" style="margin-top:16px">${t("Block A", "ব্লক A")} · ${floorName(pl.floor)}</div><div class="floor">${FLOORS[pl.floor].map(([r, n, nb]) => `<div class="${r === pl.room ? "on" : ""}"><b>${r}</b><span>${t(n, nb)}</span></div>`).join("")}</div>` : "";
    const q = D[mapDest] ? `<p class="fine">${t(`Now: ${order(mapDest).length} waiting · ${avail(mapDest).length} open`, `এখন: ${N(order(mapDest).length)} জন অপেক্ষায় · ${N(avail(mapDest).length)}টি খোলা`)}</p>` : "";
    const counters = blk === "R" ? `<div class="card-h" style="margin-top:16px">${t("Registration counters now", "রেজিস্ট্রেশন কাউন্টার এখন")}</div><div class="ctrs">
        ${[["1–4", t("Paper tickets", "কাগজের টিকিট"), t("~35 min line", "~৩৫ মিনিটের লাইন"), "busy"], ["5", t("QueueLess check-in (QR)", "QueueLess চেক-ইন (QR)"), t("no line", "লাইন নেই"), "ok"], ["6", t("Referrals & help desk", "রেফারেল ও সহায়তা"), t("2 waiting", "২ জন অপেক্ষায়"), "ok"]].map(c => `<div class="${c[3]}"><b>${t("Counter", "কাউন্টার")} ${c[0]}</b><span>${c[1]}</span><em>${c[2]}</em></div>`).join("")}</div>` : "";
    const near = blk === "A" || blk === "R" ? `<div class="near"><b>${t("Nearby", "কাছাকাছি")}</b> · ${t("Lab B-12 (~2 min walk)", "ল্যাব B-12 (~২ মিনিট)")} · ${t("Pharmacy C-3 (~3 min)", "ফার্মেসি C-3 (~৩ মিনিট)")} · ${t("Toilets & drinking water: ground floor, Block A", "শৌচাগার ও খাবার পানি: নিচতলা, ব্লক A")}</div>` : "";
    $("#mapInfo").innerHTML = `
      <div class="card-h">${t("Destination", "গন্তব্য")}</div>
      <div class="m-name">${pl.en}</div><div class="m-bn">${pl.bn}</div>
      <div class="m-meta">${blk === "E" ? t("Emergency block · open 24 hours", "জরুরি ভবন · ২৪ ঘণ্টা খোলা") : blk === "R" ? t("Registration hall", "নিবন্ধন হল") : `${t("Block", "ভবন")} ${blk} · ${floorName(pl.floor)} · ${t("Room", "রুম")} ${pl.room}`}</div>
      ${q}
      <ol class="dirs">${steps.map(s => `<li>${s}</li>`).join("")}</ol>${fl}${counters}${near}`;
  }

  /* ---------------- family & caregivers ---------------- */
  const ID_BN = { "NID": "এনআইডি", "Birth registration": "জন্ম নিবন্ধন", "Temporary patient ID": "অস্থায়ী রোগী আইডি" };
  const FAM = [
    { id: "me", en: "Myself", bn: "নিজে", name: "Account holder", age: 24, idType: "NID" },
    { id: "father", en: "Father", bn: "বাবা", name: "Abdul Mannan", age: 63, idType: "NID" },
    { id: "mother", en: "Mother", bn: "মা", name: "Rokeya Begum", age: 56, idType: "NID" },
    { id: "son", en: "Son", bn: "ছেলে", name: "Rafi", age: 4, idType: "Birth registration" },
    { id: "grandma", en: "Grandmother", bn: "দাদি", name: "Jobeda Khatun", age: 81, idType: "Temporary patient ID", tmp: "TMP-26-4821" }
  ];
  let member = FAM[0];
  function renderFam() {
    $("#famList").innerHTML = FAM.map(f => `<button class="${f === member ? "on" : ""}" data-f="${f.id}"><b>${t(f.en, f.bn)}</b><span>${esc(f.name)} · ${N(f.age)}</span></button>`).join("") +
      `<button class="add" id="famAdd">+ ${t("Add", "যোগ")}</button>`;
    $("#famNote").innerHTML = (member.id === "me" ? t("Booking for yourself.", "নিজের জন্য বুক করছেন।")
      : t(`Caregiver access: you can book, get SMS updates and cancel for ${member.name}.`, `কেয়ারগিভার অনুমতি: ${member.name}-এর জন্য বুক, SMS আপডেট ও বাতিল করতে পারবেন।`)) +
      ` · ${t("ID", "আইডি")}: ${t(member.idType, ID_BN[member.idType])}${member.tmp ? " " + member.tmp : ""}`;
    $$("#famList [data-f]").forEach(b => b.addEventListener("click", () => { member = FAM.find(f => f.id === b.dataset.f); renderFam(); }));
    $("#famAdd").addEventListener("click", openFamAdd);
  }
  function openFamAdd() {
    $("#modalBox").innerHTML = `
      <h3>${t("Add a family member", "পরিবারের সদস্য যোগ করুন")}</h3>
      <label class="field"><span>${t("Name", "নাম")}</span><input id="fmName" type="text"></label>
      <div class="row2"><label class="field"><span>${t("Relation", "সম্পর্ক")}</span><select id="fmRel">
        ${[["Daughter", "মেয়ে"], ["Son", "ছেলে"], ["Wife", "স্ত্রী"], ["Husband", "স্বামী"], ["Grandfather", "দাদা"], ["Other relative", "অন্য আত্মীয়"]].map(r => `<option value="${r[0]}|${r[1]}">${t(r[0], r[1])}</option>`).join("")}</select></label>
        <label class="field"><span>${t("Age", "বয়স")}</span><input id="fmAge" type="number" min="0" max="120"></label></div>
      <label class="field"><span>${t("Identity", "পরিচয়")}</span><select id="fmId">
        <option value="NID">${t("NID", "এনআইডি")}</option><option value="Birth registration">${t("Birth registration", "জন্ম নিবন্ধন")}</option>
        <option value="Temporary patient ID">${t("No document: issue a temporary patient ID", "কোনো কাগজ নেই: অস্থায়ী রোগী আইডি দিন")}</option></select></label>
      <label class="consent"><input type="checkbox" id="fmOk"> ${t("I have this person's (or their guardian's) permission to book and receive updates for them.", "এই ব্যক্তির (বা অভিভাবকের) অনুমতি নিয়ে তাঁর জন্য বুক ও আপডেট নিচ্ছি।")}</label>
      <div class="row2"><button class="btn ghost" id="fmCancel">${t("Cancel", "বাতিল")}</button><button class="btn primary" id="fmSave">${t("Add member", "যোগ করুন")}</button></div>`;
    $("#modal").classList.remove("hidden");
    $("#fmCancel").onclick = () => $("#modal").classList.add("hidden");
    $("#fmSave").onclick = () => {
      const name = $("#fmName").value.trim(), age = parseInt($("#fmAge").value, 10);
      if (!name) return $("#fmName").classList.add("err");
      if (isNaN(age)) return $("#fmAge").classList.add("err");
      if (!$("#fmOk").checked) return $(".consent").classList.add("err");
      const [en, bn] = $("#fmRel").value.split("|"), idType = $("#fmId").value;
      const f = { id: "m" + Date.now(), en, bn, name, age, idType, tmp: idType === "Temporary patient ID" ? "TMP-26-" + (4000 + Math.floor(Math.random() * 5000)) : null };
      FAM.push(f); member = f;
      S.audit.unshift({ at: S.now, who: t("Account holder", "অ্যাকাউন্টধারী"), what: t(`Added family member ${name} (${en})`, `পরিবারের সদস্য যোগ: ${name}`), why: t("Caregiver consent recorded", "কেয়ারগিভার অনুমতি সংরক্ষিত") });
      $("#modal").classList.add("hidden"); renderFam();
    };
  }

  /* ---------------- crowd forecast (from past queue data, sample) ---------------- */
  const HIST = { MED: [3, 5, 5, 4, 3, 2, 2, 1], CARD: [2, 3, 4, 3, 2, 2, 1, 1], PAED: [2, 4, 4, 3, 3, 2, 1, 1], GYN: [2, 3, 3, 3, 2, 2, 1, 1], ORTH: [1, 2, 3, 2, 2, 1, 1, 1], DERM: [1, 1, 2, 2, 1, 1, 1, 1], ENT: [1, 2, 2, 1, 1, 1, 1, 1], SURG: [2, 3, 3, 2, 2, 1, 1, 1] };
  let crowdDay = 1;
  function forecast(k, day) {
    const base = HIST[k] || HIST.MED;
    const arr = day === 1 ? base.map((v, i) => Math.min(5, v + (i >= 1 && i <= 2 ? 1 : 0))) : base;
    const peak = Math.max(...arr), level = peak >= 4 ? "high" : peak === 3 ? "medium" : "low";
    const morning = arr.slice(1, 4), avg = Math.round(morning.reduce((a, b) => a + b, 0) / morning.length);
    const wait = ["5–10", "5–10", "10–20", "20–35", "35–50", "50–70"][avg];
    let best = 0; for (let i = 0; i < 6; i++) if (arr[i] < arr[best]) best = i;
    const h = 8 + best;
    return { arr, level, wait, best, h };
  }
  function renderCrowd() {
    const el = $("#crowdCard"); if (!el || !lastTriage) return;
    const k = lastTriage.dept, f = forecast(k, crowdDay);
    const lv = { high: t("High", "বেশি"), medium: t("Medium", "মাঝারি"), low: t("Low", "কম") }[f.level];
    el.innerHTML = `
      <div class="crowd">
        <div class="cr-top"><b>${t("Best time to come", "কখন আসা ভালো")}</b>
          <div class="seg small" id="crowdSeg"><button class="${crowdDay === 0 ? "on" : ""}" data-d="0">${t("Today", "আজ")}</button><button class="${crowdDay === 1 ? "on" : ""}" data-d="1">${t("Tomorrow", "আগামীকাল")}</button></div></div>
        <div class="cr-bars">${f.arr.map((v, i) => `<div class="${i === f.best ? "best" : ""}"><i class="l${v}" style="height:${v * 9 + 6}px"></i><span>${(8 + i) % 12 || 12}</span></div>`).join("")}</div>
        <div class="tr-row"><span>${t("Expected crowd", "সম্ভাব্য ভিড়")} · ${dname(k)}</span><b class="cert ${f.level === "high" ? "low" : f.level === "medium" ? "medium" : "high"}">${lv}</b></div>
        <div class="tr-row"><span>${t("Ticket-counter wait without QueueLess", "QueueLess ছাড়া টিকিট লাইনে অপেক্ষা")}</span><b>${N(f.wait)} ${t("min", "মি.")}</b></div>
        <div class="tr-row"><span>${t("Recommended arrival", "আসার উপযুক্ত সময়")}</span><b>${fmt(f.h * 60)}–${fmt(f.h * 60 + 60)}</b></div>
        <p class="tri-note">${t("Forecast from past queue data (sample). It never delays urgent care: warning signs always go straight to Emergency, and priority patients are seen first.", "আগের লাইনের তথ্য থেকে পূর্বাভাস (নমুনা)। এটি কখনো জরুরি চিকিৎসা দেরি করায় না: বিপদ-সংকেত সবসময় সরাসরি জরুরি বিভাগে যায়, অগ্রাধিকার রোগী আগে দেখানো হয়।")}</p>
      </div>`;
    $$("#crowdSeg button").forEach(b => b.addEventListener("click", () => { crowdDay = +b.dataset.d; renderCrowd(); }));
  }

  /* ---------------- hospital-to-hospital referral (sample facilities) ---------------- */
  const LEVELS = [["Community Clinic", "কমিউনিটি ক্লিনিক"], ["Upazila Health Complex", "উপজেলা স্বাস্থ্য কমপ্লেক্স"], ["District Hospital", "জেলা হাসপাতাল"], ["Medical College Hospital", "মেডিকেল কলেজ হাসপাতাল"]];
  const SVC = [
    { id: "card", en: "Cardiology opinion + echocardiogram", bn: "হৃদরোগ বিশেষজ্ঞ + ইকোকার্ডিওগ্রাম", needs: ["card", "echo"], dept: "CARD" },
    { id: "surg", en: "Surgical opinion (suspected hernia)", bn: "সার্জারি পরামর্শ (সম্ভাব্য হার্নিয়া)", needs: ["surg"], dept: "SURG" },
    { id: "ct", en: "CT scan", bn: "সিটি স্ক্যান", needs: ["ct"], dept: "SURG" },
    { id: "dial", en: "Dialysis", bn: "ডায়ালাইসিস", needs: ["dial"], dept: "MED" }
  ];
  const FAC = [
    { id: "cmch", en: "Chittagong Medical College Hospital", bn: "চট্টগ্রাম মেডিকেল কলেজ হাসপাতাল", level: 3, km: 38, has: ["card", "echo", "surg", "ct", "dial"], crowd: "high", next: 14 * 60 + 30 },
    { id: "gen", en: "Chattogram General Hospital", bn: "চট্টগ্রাম জেনারেল হাসপাতাল", level: 2, km: 35, has: ["card", "surg", "ct"], crowd: "medium", next: 13 * 60 + 15 },
    { id: "uhc", en: "Rangunia Upazila Health Complex", bn: "রাঙ্গুনিয়া উপজেলা স্বাস্থ্য কমপ্লেক্স", level: 1, km: 18, has: ["surg"], crowd: "low", next: 11 * 60 + 45 }
  ];
  const R = { svc: "card", urg: "same", searched: false, sentTo: null };
  S.refs = [{ id: "REF-26-0139", at: S.now - 35, from: "Patiya Upazila Health Complex", patient: "Shahana (6, F) · Birth reg.", svc: "surg", urg: "routine", status: "sent" }];
  function renderPathway(toLevel) {
    $("#pathway").innerHTML = LEVELS.map((l, i) => `<div class="pw ${i === 1 ? "from" : ""} ${i === toLevel ? "to" : ""}"><b>${t(l[0], l[1])}</b><span>${i === 1 ? t("Referring now", "এখান থেকে রেফার") : i === toLevel ? t("Receiving", "গ্রহণকারী") : ""}</span></div>`).join(`<div class="pw-arrow">→</div>`);
  }
  function renderReferral() {
    const svc = SVC.find(x => x.id === R.svc), sent = R.sentTo ? S.refs.find(x => x.id === R.sentTo) : null;
    renderPathway(sent ? FAC.find(f => f.id === sent.fac).level : -1);
    $("#refForm").innerHTML = `
      <div class="card-h">${t("New referral", "নতুন রেফারেল")}</div>
      <div class="ref-from">${t("From", "থেকে")}: <b>Raozan Upazila Health Complex</b> · Dr. Sabrina Yasmin <span class="fine">(${t("sample", "নমুনা")})</span></div>
      <div class="ref-pt"><b>Jamal Uddin</b>, 58 M · ${t("Temporary patient ID", "অস্থায়ী রোগী আইডি")} TMP-26-5530 · 01815-XXXXXX</div>
      <label class="field"><span>${t("Clinical reason (shared with the receiving hospital)", "চিকিৎসার কারণ (গ্রহণকারী হাসপাতাল দেখবে)")}</span>
        <textarea rows="3" id="refWhy">Breathless on walking for 2 weeks, ankle swelling. ECG: LVH. Needs echocardiogram and cardiology opinion. BP 160/100 on amlodipine.</textarea></label>
      <label class="field"><span>${t("Service needed", "প্রয়োজনীয় সেবা")}</span><select id="refSvc">${SVC.map(x => `<option value="${x.id}" ${x.id === R.svc ? "selected" : ""}>${t(x.en, x.bn)}</option>`).join("")}</select></label>
      <div class="field"><span>${t("Urgency", "জরুরিতা")}</span>
        <div class="seg" id="refUrg">${[["routine", "Within 3 days", "৩ দিনের মধ্যে"], ["same", "Same day", "আজই"], ["emerg", "Emergency", "জরুরি"]].map(u => `<button class="${R.urg === u[0] ? "on" : ""}" data-u="${u[0]}">${t(u[1], u[2])}</button>`).join("")}</div></div>
      <button class="btn primary block" id="refFind">${t("Find suitable facilities", "উপযুক্ত প্রতিষ্ঠান খুঁজুন")}</button>`;
    $("#refSvc").addEventListener("change", e => { R.svc = e.target.value; R.searched = false; R.sentTo = null; renderReferral(); });
    $$("#refUrg button").forEach(b => b.addEventListener("click", () => { R.urg = b.dataset.u; R.searched = false; R.sentTo = null; renderReferral(); }));
    $("#refFind").addEventListener("click", () => {
      R.searched = true; R.sentTo = null;
      if (R.urg === "emerg") { S.emerg.unshift({ at: S.now, src: t("Referral", "রেফারেল"), who: "Jamal Uddin, 58 M (Raozan UHC)", text: t("Emergency referral: ambulance on the way, ETA ~60 min", "জরুরি রেফারেল: অ্যাম্বুলেন্স আসছে, প্রায় ৬০ মিনিট"), ack: null }); renderAll(); }
      renderReferral();
    });
    const out = $("#refResult");
    if (!R.searched) { out.innerHTML = `<div class="card-h">${t("Suitable facilities", "উপযুক্ত প্রতিষ্ঠান")}</div><p class="fine">${t("Choose the service and urgency, then search. QueueLess matches services, distance and today's crowd.", "সেবা ও জরুরিতা বেছে খুঁজুন। QueueLess সেবা, দূরত্ব ও আজকের ভিড় মিলিয়ে দেখায়।")}</p>`; return; }
    if (R.urg === "emerg") {
      out.innerHTML = `<div class="card-h">${t("Emergency referral", "জরুরি রেফারেল")}</div>
        <div class="alert red"><b>${t("Don't send an emergency through a queue.", "জরুরি রোগীকে লাইনে পাঠাবেন না।")}</b>${t("Arrange an ambulance to the nearest suitable Emergency (Chittagong Medical College Hospital, 38 km) and phone ahead. The receiving Emergency has been alerted with the clinical summary (demo).", "নিকটতম উপযুক্ত জরুরি বিভাগে (চট্টগ্রাম মেডিকেল কলেজ হাসপাতাল, ৩৮ কিমি) অ্যাম্বুলেন্সে পাঠান ও আগে ফোন করুন। গ্রহণকারী জরুরি বিভাগকে চিকিৎসা-সারাংশসহ জানানো হয়েছে (ডেমো)।")}</div>
        <p class="fine">${t("The alert now shows in the Doctor and Hospital admin tabs.", "সতর্কতাটি এখন ডাক্তার ও প্রশাসন ট্যাবে দেখা যাচ্ছে।")}</p>`;
      return;
    }
    if (sent) {
      const fac = FAC.find(f => f.id === sent.fac), d = D[svc.dept];
      const st = { sent: t("Sent · waiting for the hospital to accept", "পাঠানো হয়েছে · হাসপাতালের গ্রহণের অপেক্ষা"), accepted: t(`Accepted · token ${sent.tok}`, `গৃহীত · টোকেন ${sent.tok}`), info: t("Hospital asked for more information", "হাসপাতাল আরও তথ্য চেয়েছে") }[sent.status];
      out.innerHTML = `<div class="card-h">${t("Referral record", "রেফারেল রেকর্ড")}</div>
        <div class="refrec"><div><div class="t-label">${t("Referral", "রেফারেল")}</div><div class="rr-id">${sent.id}</div><div class="rr-st ${sent.status}">${st}</div></div><div class="qr" id="refQr"></div></div>
        <div class="tr-row"><span>${t("To", "প্রতি")}</span><b>${t(fac.en, fac.bn)}</b></div>
        <div class="tr-row"><span>${t("Service", "সেবা")}</span><b>${t(svc.en, svc.bn)}</b></div>
        <div class="card-h" style="margin-top:14px">${t("What the patient receives (SMS + printed slip)", "রোগী যা পান (SMS + প্রিন্ট স্লিপ)")}</div>
        <ol class="dirs">
          <li>${t(`Go to ${fac.en}, Block ${d.block}, ${floorName(d.floor).toLowerCase()}, room ${d.room} (${d.en}).`, `${fac.bn}, ব্লক ${d.block}, ${floorName(d.floor)}, রুম ${d.room} (${d.bn})-এ যান।`)}</li>
          <li>${t("Show this referral at registration counter 6 (referrals). No new registration needed: your details are already there.", "রেজিস্ট্রেশন কাউন্টার ৬-এ (রেফারেল) এটি দেখান। নতুন নিবন্ধন লাগবে না: আপনার তথ্য আগেই পৌঁছে গেছে।")}</li>
          <li>${t("Bring your current medicines and ECG report.", "বর্তমান ওষুধ ও ইসিজি রিপোর্ট সাথে আনুন।")}</li>
          <li>${sent.status === "accepted" ? t(`Your window: ${winText(P.find(x => x.tok === sent.tok))}. Leave Raozan about 1.5 hours before.`, `আপনার সময়: ${winText(P.find(x => x.tok === sent.tok))}। প্রায় দেড় ঘণ্টা আগে রাউজান থেকে রওনা দিন।`) : t("You'll get an SMS with your token and arrival window once the hospital accepts.", "হাসপাতাল গ্রহণ করলে টোকেন ও আসার সময় SMS-এ পাবেন।")}</li>
        </ol>
        ${sent.status === "sent" ? `<p class="fine">${t("Open the Hospital admin tab to accept it as the receiving hospital.", "গ্রহণকারী হাসপাতাল হিসেবে গ্রহণ করতে প্রশাসন ট্যাব খুলুন।")}</p>` : ""}`;
      drawQRInto($("#refQr"), sent.id);
      return;
    }
    const cl = c => ({ high: t("High", "বেশি"), medium: t("Medium", "মাঝারি"), low: t("Low", "কম") }[c]);
    out.innerHTML = `<div class="card-h">${t("Suitable facilities", "উপযুক্ত প্রতিষ্ঠান")} · ${t(svc.en, svc.bn)}</div>` + FAC.map(f => {
      const ok = svc.needs.every(n => f.has.includes(n));
      return `<div class="fac ${ok ? "" : "no"}">
        <div class="fac-h"><b>${t(f.en, f.bn)}</b><span>${t(LEVELS[f.level][0], LEVELS[f.level][1])} · ${N(f.km)} km</span></div>
        <div class="fac-svc">${svc.needs.map(n => `<i class="${f.has.includes(n) ? "y" : "n"}">${f.has.includes(n) ? "✓" : "✗"} ${{ card: t("Cardiology", "হৃদরোগ"), echo: t("Echo", "ইকো"), surg: t("Surgery", "সার্জারি"), ct: "CT", dial: t("Dialysis", "ডায়ালাইসিস") }[n]}</i>`).join("")}</div>
        <div class="fac-m">${t("Crowd today", "আজকের ভিড়")}: <b>${cl(f.crowd)}</b> · ${t("Next window", "পরবর্তী সময়")}: <b>${fmt(f.next)}</b></div>
        ${ok ? `<button class="btn primary small" data-send="${f.id}">${t("Send referral", "রেফারেল পাঠান")}</button>` : `<em class="fac-no">${t("Service not available here", "এখানে সেবাটি নেই")}</em>`}
      </div>`;
    }).join("") + `<p class="fine">${t("Service availability shown is sample data.", "দেখানো সেবার তথ্য নমুনা।")}</p>`;
    $$("[data-send]").forEach(b => b.addEventListener("click", () => {
      const id = "REF-26-0" + (140 + S.refs.length);
      S.refs.unshift({ id, at: S.now, from: "Raozan Upazila Health Complex", patient: "Jamal Uddin (58, M) · TMP-26-5530", svc: R.svc, urg: R.urg, status: "sent", fac: b.dataset.send });
      R.sentTo = id;
      S.sms.unshift({ at: S.now, to: "Jamal Uddin · " + id, text: t(`Referral ${id} sent to ${FAC.find(f => f.id === b.dataset.send).en}. You'll get your token and arrival window by SMS.`, `রেফারেল ${id} পাঠানো হয়েছে। টোকেন ও আসার সময় SMS-এ পাবেন।`) });
      S.audit.unshift({ at: S.now, who: "Dr. Sabrina Yasmin (Raozan UHC)", what: t(`Referral ${id} sent`, `রেফারেল ${id} পাঠানো`), why: t(svc.en, svc.bn) });
      renderAll(); renderReferral();
    }));
  }
  function drawQRInto(el, seed) { if (el) drawQR(seed, el); }
  function renderRefInbox() {
    const el = $("#refInbox"); if (!el) return;
    el.innerHTML = `<div class="card-h">${t("Incoming referrals", "আগত রেফারেল")}</div>` + (S.refs.map((r, i) => {
      const svc = SVC.find(x => x.id === r.svc);
      return `<div class="refrow"><div><b>${r.id}</b> · ${esc(r.from)}<div class="st">${esc(r.patient)} · ${t(svc.en, svc.bn)} · ${r.urg === "same" ? t("same day", "আজই") : t("within 3 days", "৩ দিনের মধ্যে")}</div></div>
        <div>${r.status === "sent" ? `<button class="mini" data-acc="${i}">${t("Accept & book", "গ্রহণ ও বুক")}</button><button class="mini" data-info="${i}">${t("Ask for more info", "আরও তথ্য চান")}</button>` : r.status === "accepted" ? `<span class="st here">✓ ${t("Accepted", "গৃহীত")} · ${r.tok}</span>` : `<span class="st">${t("Info requested", "তথ্য চাওয়া হয়েছে")}</span>`}</div></div>`;
    }).join("") || `<p class="fine">—</p>`);
    $$("[data-acc]", el).forEach(b => b.addEventListener("click", () => {
      const r = S.refs[+b.dataset.acc], svc = SVC.find(x => x.id === r.svc);
      const p = addP({ dept: svc.dept, name: r.patient.split(" (")[0] + " (referral)", age: "—", c: t("Referral: ", "রেফারেল: ") + svc.en, bn: svc.bn, prio: r.urg === "same" ? "prio" : "routine", checked: false, channel: "Referral", note: t(`Referred by ${r.from}. Clinical summary attached.`, `${r.from} থেকে রেফার। চিকিৎসা-সারাংশ সংযুক্ত।`) });
      p.notBefore = S.now + 105; r.status = "accepted"; r.tok = p.tok;
      S.sms.unshift({ at: S.now, to: r.patient.split(" (")[0] + " · " + p.tok, text: t(`Referral ${r.id} accepted. Token ${p.tok}, ${dname(svc.dept)}, room ${D[svc.dept].room}. Window ${winText(p)}.`, `রেফারেল ${r.id} গৃহীত। টোকেন ${p.tok}, ${dname(svc.dept)}, রুম ${D[svc.dept].room}। সময় ${winText(p)}।`) });
      S.audit.unshift({ at: S.now, who: "OPD admin", what: t(`Accepted referral ${r.id} → ${p.tok}`, `রেফারেল ${r.id} গৃহীত → ${p.tok}`), why: "" });
      renderAll();
    }));
    $$("[data-info]", el).forEach(b => b.addEventListener("click", () => { const r = S.refs[+b.dataset.info]; r.status = "info"; S.audit.unshift({ at: S.now, who: "OPD admin", what: t(`Asked ${r.from} for more information on ${r.id}`, `${r.id}-এর জন্য আরও তথ্য চাওয়া`), why: "" }); renderAll(); }));
  }

  /* ---------------- render all ---------------- */
  function renderAll() {
    $("#clock").textContent = fmt(S.now);
    renderToken(); renderDoctor(); renderAdmin(); renderEmerg($("#docEmerg")); renderRefInbox();
    if ($("#view-map").classList.contains("active")) renderMap();
    if ($("#view-referral").classList.contains("active")) renderReferral();
  }

  ussdRender();
  applyLang();
})();

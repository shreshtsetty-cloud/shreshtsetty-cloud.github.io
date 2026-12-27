/* Closing plan: dates, hold-ups and paper checks. No AI in this file. Dates are local YYYY-MM-DD strings. */
(function (root) {
  const D = 864e5, toN = s => { const [y, m, d] = s.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / D); };
  const toS = n => new Date(n * D).toISOString().slice(0, 10);
  // id, name, who does it, usual days, what must finish first, when it applies. Days are starting guesses.
  const STEPS = [
    ["mou", "MoU and token", "Buyer", 1, []],
    ["ec", "Fresh encumbrance certificate", "Our team", 3, []],
    ["title", "Lawyer clears the title", "Lawyer", 5, ["ec"]],
    ["khata", "e-Khata in the seller's name", "Seller", 12, []],
    ["dues", "Society no-dues letter", "Society", 5, []],
    ["letter", "Loan closure letter and list of papers", "Seller's bank", 7, [], "sellerLoan"],
    ["nri", "NRI seller's tax worked out", "Tax adviser", 12, [], "nri"],
    ["apply", "Loan papers complete", "Buyer", 4, ["mou"], "buyerLoan"],
    ["sanction", "Loan approved", "Buyer's bank", 8, ["apply"], "buyerLoan"],
    ["bankcheck", "Bank's legal and value check", "Buyer's bank", 6, ["sanction", "ec", "khata", "letter"], "buyerLoan"],
    ["deed", "Sale deed agreed", "Lawyer", 3, ["title", "khata", "nri"]],
    ["slot", "Stamp duty paid, slot booked", "Buyer", 2, ["deed", "bankcheck", "dues", "letter"]],
    ["register", "Registration", "Everyone", 1, ["slot"]],
    ["pay", "Money reaches the seller", "Buyer's bank", 8, ["register"]],
    ["originals", "Seller's bank releases the papers", "Seller's bank", 14, ["pay"], "sellerLoan"],
    ["tds", "Buyer files TDS, Form 141", "Buyer", 5, ["pay"]]
  ].map(s => ({ id: s[0], name: s[1], who: s[2], days: s[3], deps: s[4], cond: s[5] }));
  const PAPERS = { deed: "Seller's sale deed", khata: "e-Khata", ec: "Encumbrance certificate", letter: "Loan closure letter", dues: "Society no-dues letter", tax: "Property tax receipt", oc: "Occupancy certificate", mou: "MoU", id: "PAN card", other: "Other paper" };

  const stepsFor = h => STEPS.filter(s => !s.cond || h[s.cond]);
  const names = a => (a || []).map(n => String(n).toLowerCase().replace(/[^a-z ]/g, " ").replace(/\b(mr|mrs|ms|dr|smt|shri|sri)\b/g, " ").trim().split(/\s+/).sort().join(" ")).filter(Boolean).sort();
  const unit = u => String(u || "").toLowerCase().replace(/flat|unit|no|apartment/g, "").replace(/[^a-z0-9]/g, "");
  const nice = s => { const [, m, d] = s.split("-"); return +d + " " + "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[m - 1]; };
  const list = a => (a || []).join(" and ");

  // Paper checks. Each issue names the step it holds up.
  function check(h, payN) {
    const out = [], P = h.papers || [], base = P.find(p => p.type === "deed"), own = base?.names?.length ? base.names : h.sellers, add = (key, step, short, text, fix) => { if (!(h.okd || []).includes(key)) out.push({ key, step, short, text, fix }); };
    for (const p of P) {
      const nm = PAPERS[p.type] || "Paper", low = nm.replace(/^[A-Z](?=[a-z])/, m => m.toLowerCase());
      if (p !== base && ["khata", "ec", "letter", "tax", "mou"].includes(p.type) && p.names?.length && own?.length && names(p.names).join("|") !== names(own).join("|")) {
        const fewer = names(p.names).length < names(own).length;
        add(p.type + ":name:" + list(p.names), p.type === "letter" ? "letter" : p.type === "mou" ? "mou" : p.type === "tax" ? "khata" : p.type, fewer ? `An owner is missing from the ${low}` : `Names don't match on the ${low}`, `${nm} says "${list(p.names)}". The sale deed says "${list(own)}".`, fewer ? "Get every owner added or signing." : "Get the name corrected, or ask the lawyer if a one-and-the-same-person affidavit will do.");
      }
      if (p.unit && h.unit && unit(p.unit) !== unit(h.unit)) add(p.type + ":unit:" + p.unit, { khata: "khata", ec: "ec", letter: "letter", dues: "dues", mou: "mou" }[p.type] || "title", `The ${low} is for another flat`, `${nm} is for flat ${p.unit}. This home is ${h.unit}.`, "Ask for the right paper.");
      if (p !== base && p.area > 0 && base?.area > 0 && Math.abs(p.area - base.area) / base.area > .01) add(p.type + ":area:" + p.area, p.type === "khata" ? "khata" : "title", `The size on the ${low} doesn't match`, `${nm} shows ${p.area} sq ft. The sale deed shows ${base.area}.`, "Ask the lawyer which is right before the deed is drafted.");
      if (p.type === "letter" && p.date && payN && payN - toN(p.date) > 30 && h.sellerLoan) add("letter:old:" + p.date, null, "The loan closure letter will be too old", `The loan closure letter is dated ${nice(p.date)} and will be ${payN - toN(p.date)} days old when the bank pays.`, "Banks can ask for one under a month old. Ask for a fresh one a week before registration.");
    }
    return out;
  }

  function run(h, today, zero, issues) {
    const T = toN(today), R = {};
    for (const s of stepsFor(h)) {
      const st = h.steps?.[s.id] || {}, held = issues.some(i => i.step === s.id), dur = h.buyerLoan || s.id !== "pay" ? s.days : 1;
      const deps = s.deps.filter(d => R[d]), ready = Math.max(T, ...deps.map(d => R[d].end)); let start, end, state = st.state || "todo";
      if (state === "done" && held) state = "held";
      if (state === "done") { end = Math.min(T, st.on ? toN(st.on) : T); start = st.from ? Math.min(end, toN(st.from)) : end - Math.min(dur, 6); }
      else if (s.id === zero) { start = ready; end = ready; }
      else if (state === "held") { start = T; end = Math.max(T + 7, st.eta ? toN(st.eta) : 0); }
      else { start = state === "doing" && st.from ? toN(st.from) : ready; end = st.eta && toN(st.eta) >= T ? Math.max(ready, toN(st.eta)) : state === "doing" ? Math.max(ready, start + dur, T + 2) : ready + dur; }
      const late = state === "doing" && !!st.from && T > toN(st.from) + dur;
      R[s.id] = { ...s, state, start, end, ready, deps, late, open: state !== "done" && deps.every(d => R[d].state === "done"), overdue: late ? T - toN(st.from) - dur : 0, note: st.note || "" };
    }
    return R;
  }

  function plan(h, today) {
    let issues = check(h, 0), R = run(h, today, null, issues); const pay = R.pay.end;
    issues = check(h, pay);
    // walk back from the money to find what decides the date
    const crit = new Set(), walk = id => { if (crit.has(id)) return; crit.add(id); const r = R[id]; if (r.state === "done") return; for (const d of r.deps) if (R[d].state !== "done" && R[d].end >= r.start && r.ready === R[d].end) walk(d); };
    walk("pay");
    const calls = Object.values(R).filter(r => r.open && !["originals", "tds"].includes(r.id)).map(r => ({ step: r, saves: pay - run(h, today, r.id, check(h, 0)).pay.end, issue: issues.find(i => i.step === r.id) }))
      .sort((a, b) => b.saves - a.saves || b.step.overdue - a.step.overdue);
    const late = h.promised ? pay - toN(h.promised) : 0, done = R.pay.state === "done";
    return { rows: Object.values(R), R, pay: toS(pay), payN: pay, late, crit, calls, issues, block: calls[0], done };
  }
  root.Plan = { STEPS, PAPERS, plan, stepsFor, toN, toS };
})(typeof window === "undefined" ? globalThis : window);

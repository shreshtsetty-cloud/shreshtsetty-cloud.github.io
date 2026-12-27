/* Deal engine. All money in lakh rupees. No AI in this file: every price is calculated here. */
(function (root) {
  // Truva's own asking prices, truva.in/buy/bangalore, 22 Dec 2026: society, locality, bhk, sqft, lakh
  const COMPS = [
    ["Ahad Euphoria", "Chikkakannalli", 2, 1059, 135], ["Emmanuel Heights", "Choodasandra", 4, 2908, 369],
    ["Sobha Silicon Oasis", "Parappana Agrahara", 2, 1369, 194], ["Godrej Park Retreat", "Chikkakannalli", 2, 1210, 145],
    ["Uber Verdant", "Chikkabellandur", 2, 1300, 165], ["Uber Verdant", "Chikkabellandur", 3, 1548, 215],
    ["Sunny Verano", "Chikkakannalli", 3, 1395, 158], ["Sobha Silicon Oasis", "Parappana Agrahara", 2, 1369, 196],
    ["Sobha Silicon Oasis", "Parappana Agrahara", 3, 1595, 229], ["Ahad Euphoria", "Chikkakannalli", 4, 1862, 239],
    ["Bren Imperia", "Kasavanahalli", 2, 1359, 212], ["RBD Stillwaters", "Haralur", 3, 1981, 269]
  ].map(c => ({ society: c[0], locality: c[1], bhk: c[2], sqft: c[3], price: c[4], psf: c[4] * 1e5 / c[3] }));

  // Starting assumptions. Every one can be changed on the page.
  const RULES = { target: 4, maxLoss: 15, listGap: 3, capital: 14, token: 5, maint: 4, fixed: 1.5, sellerMonthly: 0, outright: false };
  // Work rates: [label, lakh per sqft, lakh per bathroom, lakh flat]
  const WORKS = {
    deepclean: ["Deep clean and small fixes", 0.00015, 0, 0.1], paint: ["Full repaint", 0.0007, 0, 0],
    kitchen: ["Kitchen refresh", 0, 0, 2], bathrooms: ["Bathroom refresh", 0, 0.7, 0],
    floors: ["Floor polish or repair", 0.0008, 0, 0], electrical: ["Lights and electrical", 0.0003, 0, 0.2],
    waterproofing: ["Seepage repair", 0, 0, 1.2], woodwork: ["Wardrobes and doors", 0.001, 0, 0.3]
  };
  const STAMP = 0.076; // Karnataka resale above 45 lakh: 5% duty + 10% cess and 2% surcharge on the duty + 2% registration

  const words = s => String(s || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(w => w.length > 3 && !/^(phase|block|apartments?|tower|road)$/.test(w));
  const same = (a, b) => { const B = words(b); return words(a).some(w => B.includes(w)); };

  function value(d, comps) {
    const base = comps?.length ? comps.map(c => ({ ...c, psf: c.price * 1e5 / c.sqft })) : COMPS;
    const rows = base.map(c => {
      const soc = same(d.society, c.society), loc = same(d.locality, c.locality);
      const w = (soc ? 8 : loc ? 3 : 1) * (c.bhk === +d.bhk ? 2 : 1) * Math.exp(-Math.abs(d.sqft - c.sqft) / 450);
      return { ...c, w, soc, loc };
    }).sort((a, b) => b.w - a.w);
    const W = rows.reduce((s, r) => s + r.w, 0), psf = rows.reduce((s, r) => s + r.w * r.psf, 0) / W;
    const sd = Math.sqrt(rows.reduce((s, r) => s + r.w * (r.psf - psf) ** 2, 0) / W) / psf;
    const match = rows.some(r => r.soc) ? "society" : rows.some(r => r.loc) ? "locality" : "none";
    const adj = [];
    if (d.floor === 0) adj.push(["Ground floor", -2]);
    if (d.floor >= 8) adj.push(["High floor", 1]);
    if (/east|north/i.test(d.facing || "")) adj.push(["East or north facing", 1]);
    if (d.parking === 0) adj.push(["No parking", -4]);
    if (d.age >= 10) adj.push(["Over 10 years old", -3]);
    if (d.demand === "weak") adj.push(["Slow demand", -3]);
    return { rows: rows.map(r => ({ ...r, share: r.w / W })), psf, match, adj, sd: Math.max(match === "none" ? 0.1 : match === "society" ? 0.035 : 0.05, Math.min(sd * 0.7, 0.1)) };
  }

  function works(d) {
    const baths = d.baths || Math.max(1, d.bhk);
    return (d.works || []).filter(k => WORKS[k]).map(k => { const w = WORKS[k]; return [w[0], w[1] * d.sqft + w[2] * baths + w[3]]; });
  }

  function days(d) {
    const out = [["Prepare and stage", 16], ["Find a buyer", 19], ["Buyer's loan and registration", 38]];
    if (d.tenant) out.push(["Tenant to move out", 30]);
    if (d.loan) out.push(["Close the seller's loan", 10]);
    if (d.nri) out.push(["NRI seller paperwork", 10]);
    if (d.demand === "weak") out.push(["Slow demand", 45]);
    if (d.demand === "strong") out.push(["Strong demand", -7]);
    return out;
  }

  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const DRAWS = (() => { const r = rng(7), n = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); return Array.from({ length: 3000 }, () => [n(), n(), n()]); })();

  function costs(g, sale, workCost, t, d, R) {
    const m = t / 30, tied = R.outright ? g * (1 + STAMP) : g * R.token / 100;
    return {
      works: workCost, fixed: R.fixed, upkeep: R.maint * d.sqft / 1e5 * m, seller: R.sellerMonthly * m,
      capital: (tied + workCost + R.fixed) * R.capital / 100 * t / 365, stamp: R.outright ? g * STAMP : 0
    };
  }
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

  function analyse(d, rules) {
    const R = { ...RULES, ...rules }, v = value(d, R.comps), adj = v.adj.reduce((s, a) => s + a[1], 0) / 100;
    const list = v.psf * d.sqft / 1e5 * (1 + adj), sale = d.saleOverride > 0 ? +d.saleOverride : list * (1 - R.listGap / 100);
    const W = works(d), workCost = W.reduce((s, w) => s + w[1], 0), T = days(d), t = T.reduce((s, x) => s + x[1], 0);
    const profitAt = g => sale - g - sum(costs(g, sale, workCost, t, d, R));
    const runs = g => DRAWS.map(z => {
      const s = sale * (1 + v.sd * z[0]), tt = t * Math.exp(0.35 * z[1]), wc = workCost * Math.max(0.8, 1.08 + 0.15 * z[2]);
      return s - g - sum(costs(g, s, wc, tt, d, R));
    });
    const lossAt = g => runs(g).filter(p => p < 0).length / DRAWS.length;
    const ok = g => profitAt(g) / sale >= R.target / 100 && lossAt(g) <= R.maxLoss / 100;
    let lo = sale * 0.4, hi = sale; for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; ok(mid) ? lo = mid : hi = mid; }
    const max = Math.floor(lo * 2) / 2, top = d.ask > 0 ? Math.min(max, +d.ask) : max, open = Math.floor(top * 0.965 * 2) / 2;

    const stops = [], checks = [];
    if (d.dispute === true) stops.push("There is a dispute or litigation on the home");
    if (d.title === false) stops.push("The title is not clear");
    if (d.khata === "B") stops.push("B khata: many banks will not lend on it, so most buyers drop out");
    if (d.oc === false) stops.push("No occupancy certificate, which can block a buyer's loan");
    if (d.dispute == null) checks.push("Search for litigation on the home and the land");
    if (d.title == null) checks.push("Get the title deeds and encumbrance certificate checked by a lawyer");
    if (!d.khata) checks.push("Ask for the khata certificate and extract");
    if (d.oc == null) checks.push("Ask for the occupancy certificate");
    if (d.loan == null) checks.push("Ask whether there is a loan on the home, and the balance");
    if (d.loan) checks.push("Get the loan balance letter and foreclosure terms");
    if (d.tenant) checks.push("See the rent agreement and agree a move-out date");
    checks.push("Get a no-dues letter from the society");
    if (v.match === "none") checks.push("No comparable home nearby: get a local valuation before making an offer");

    const ask = +d.ask || null, gap = ask ? ask - max : null;
    let verdict = "price";
    if (stops.length) verdict = "stop"; else if (ask) verdict = gap <= 0 ? "take" : gap / ask <= 0.1 ? "renegotiate" : "walk";
    const at = ask && verdict === "take" ? ask : max;
    const sim = runs(at).sort((a, b) => a - b), q = p => sim[Math.floor(p * sim.length)];
    const c = costs(at, sale, workCost, t, d, R);
    // What the answer turns on: change one thing, see the ceiling move
    const re = (dd, rr) => { const x = { ...d, ...dd }; return analyse(x, { ...R, ...rr }).max - max; };
    return { R, v, list, sale, W, workCost, T, t, max, top, open, ask, gap, at, verdict, stops, checks, c, profit: profitAt(at), loss: lossAt(at),
      askProfit: ask ? profitAt(ask) : null, askLoss: ask ? lossAt(ask) : null, sim, p10: q(.1), p50: q(.5), p90: q(.9), re,
      ladder: [open, open + (top - open) * .5, open + (top - open) * .8, top].map(x => Math.floor(x * 2) / 2) };
  }

  root.Engine = { COMPS, RULES, WORKS, STAMP, analyse, value };
})(typeof window === "undefined" ? globalThis : window);

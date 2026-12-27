/* Full House engine: how well a person fits a room, and one plan for every open room. No network, no AI. */
(root => {
  // Approximate centre of each area. Distances are straight lines, only for ranking.
  const AREAS = { "Bellandur": [12.926, 77.676], "Brookefield": [12.966, 77.717], "BTM Layout": [12.916, 77.61], "Cox Town": [12.997, 77.623], "CV Raman Nagar": [12.985, 77.663], "Domlur": [12.961, 77.638], "Electronic City": [12.845, 77.66], "Haralur Road": [12.9, 77.662], "Hebbal": [13.036, 77.597], "HSR Layout": [12.912, 77.645], "Indiranagar": [12.978, 77.641], "Jayanagar": [12.925, 77.593], "JP Nagar": [12.907, 77.585], "Kalyan Nagar": [13.024, 77.64], "Koramangala": [12.935, 77.624], "Mahadevpura": [12.991, 77.687], "Manyata Tech Park": [13.048, 77.621], "Marathahalli": [12.956, 77.701], "MG Road": [12.975, 77.606], "Richards Town": [13.003, 77.615], "Richmond Town": [12.963, 77.603], "Sarjapura Road": [12.905, 77.69], "Whitefield": [12.97, 77.75] };
  const km = (a, b) => { const p = AREAS[a], q = AREAS[b]; if (!p || !q) return null; const x = (p[1] - q[1]) * 108.5, y = (p[0] - q[0]) * 110.6; return Math.sqrt(x * x + y * y); };
  const D = s => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
  const days = (a, b) => D(b) - D(a);                       // whole days from a to b
  const isOpen = r => r.state !== "let";                    // on notice, or empty
  const rs = n => "₹" + Math.round(n).toLocaleString("en-IN");
  const pl = (n, w) => n + " " + w + (n === 1 ? "" : "s");

  const low = L => L.map(x => x === "AC" ? x : x.toLowerCase()).join(", ");
  /* One room, one person. Points: money 25, timing 25, place 20, flatmates 20, room 10. */
  function fit(home, room, p, today) {
    const good = [], bad = [], ask = []; let score = 0, block = "";
    if (home.policy === "Women only" && p.gender === "Man") block = "This home is for women only";
    if (home.policy === "Men only" && p.gender === "Woman") block = "This home is for men only";
    if (home.policy !== "Any" && !p.gender) ask.push("Their gender, because this home has a policy");

    if (!p.budget) { score += 12; ask.push("Their budget"); }
    else { const over = room.rent - p.budget; if (over <= 0) { score += 25; good.push("Rent is within budget"); } else if (over <= p.budget * .1) { score += 25 - 13 * over / (p.budget * .1); bad.push(rs(over) + " over their budget"); } else block = block || rs(over) + " over their budget"; }

    const from = !room.free || days(today, room.free) < 0 ? today : room.free; let gap = 0;
    if (!p.move) { score += 12; ask.push("Their move-in date"); }
    else { const mv = days(today, p.move) < 0 ? today : p.move; gap = Math.max(0, days(from, mv)); const wait = Math.max(0, days(mv, from));
      if (gap > 45) block = block || "Moves in " + gap + " days after the room is free";
      score += Math.max(0, 25 * (1 - gap / 30) - Math.max(0, wait - 3) * 1);
      if (wait > 3) bad.push("Must wait " + pl(wait, "day") + " for the room"); else if (gap > 3) bad.push("Room sits empty for " + pl(gap, "day")); else good.push(gap ? "Only " + pl(gap, "empty day") : "No empty days"); }

    const near = p.areas?.includes(home.area), d = p.office ? km(home.area, p.office) : null;
    if (near && (d == null || d <= 6)) { score += 20; good.push(d == null ? "Wants " + home.area : d < 1 ? "Office is in the same area" : "About " + Math.max(1, Math.round(d)) + " km from their office"); }
    else if (d != null) { score += Math.max(0, 20 - Math.max(0, d - 2) * 1.8); d <= 6 ? good.push(d < 1 ? "Office is in the same area" : "About " + Math.max(1, Math.round(d)) + " km from their office") : bad.push("About " + Math.round(d) + " km from their office"); }
    else if (near) { score += 20; good.push("Wants " + home.area); }
    else if (p.areas?.length) { const m = Math.min(...p.areas.map(a => km(a, home.area) ?? 99)); score += Math.max(0, 16 - m * 2); bad.push("Asked for " + p.areas.slice(0, 2).join(" or ")); }
    else { score += 10; ask.push("Where they work"); }

    const mates = home.rooms.filter(r => r !== room && r.state === "let"), known = mates.filter(r => r.res), L = known.map(r => r.res); let f = 20;
    if (mates.length) {
      const no = (a, b) => (a.wont?.includes("Smoking") && b.smoke === "Yes" ? ["smoking"] : []).concat(a.wont?.includes("Meat in the kitchen") && b.food === "Non-veg" ? ["meat in the kitchen"] : []);
      const c1 = [...new Set(L.flatMap(m => no(p, m)))], c2 = [...new Set(L.flatMap(m => no(m, p)))];
      if (c1.length) { f -= 18; bad.push("They don’t want " + c1.join(" or ") + ", but a flatmate does it"); }
      if (c2.length) { f -= 18; bad.push("A flatmate doesn’t want " + c2.join(" or ")); }
      if (p.hours && L.some(m => m.hours && m.hours !== p.hours && m.hours !== "Either") && p.hours !== "Either") { f -= 5; bad.push("Different sleep times in the home"); }
      if (!c1.length && !c2.length && L.length) { if (p.smoke && p.food) good.push(L.length === mates.length ? "No clash with flatmates" : "No clash with the flatmates we know"); }
      if (!p.smoke) { f -= 4; ask.push("Whether they smoke"); }
      if (!p.food) { f -= 2; ask.push("What they eat"); }
      if (known.length < mates.length) f -= 6 * (mates.length - known.length) / mates.length;
    } else good.push(home.rooms.length > 1 ? "First to move in" : "Whole home, no flatmates");
    score += Math.max(0, f);

    const need = p.needs || [], have = room.feat || [], miss = need.filter(n => !have.includes(n));
    if (!need.length) score += 8; else { score += 10 * (1 - miss.length / need.length); miss.length ? (have.length ? bad.push("No " + low(miss)) : ask.push("If the room has: " + low(miss))) : good.push("Has " + low(need)); }
    return { ok: !block, block, score: Math.round(Math.max(0, Math.min(100, score))), gap, lost: gap * room.rent / 30, good, bad, ask };
  }

  /* Best one-to-one pairing across all rooms (Hungarian method), so two rooms never count on the same person. */
  function assign(V) {
    const n = V.length, m = Math.max(n, V[0]?.length || 0); if (!n) return [];
    const u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), p = Array(m + 1).fill(0), way = Array(m + 1).fill(0), c = (i, j) => -(V[i - 1][j - 1] || 0);
    for (let i = 1; i <= n; i++) { p[0] = i; let j0 = 0; const mn = Array(m + 1).fill(Infinity), used = Array(m + 1).fill(false);
      do { used[j0] = true; const i0 = p[j0]; let dl = Infinity, j1 = 0; for (let j = 1; j <= m; j++) if (!used[j]) { const k = c(i0, j) - u[i0] - v[j]; if (k < mn[j]) { mn[j] = k; way[j] = j0; } if (mn[j] < dl) { dl = mn[j]; j1 = j; } } for (let j = 0; j <= m; j++) used[j] ? (u[p[j]] += dl, v[j] -= dl) : mn[j] -= dl; j0 = j1; } while (p[j0]);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0); }
    const out = Array(n).fill(-1); for (let j = 1; j <= m; j++) if (p[j] && V[p[j] - 1][j - 1] > 0) out[p[j] - 1] = j - 1; return out;
  }
  const STEPS = ["Called", "Visit booked", "Token paid"], HARD = STEPS.slice(1); // a call can still be re-planned, a visit can’t
  const live = (S, room) => S.links.find(l => l.room === room && STEPS.includes(l.step));
  function plan(S, today) {
    const rooms = S.homes.flatMap(h => h.rooms.filter(isOpen).map(r => ({ h, r }))), ppl = S.people.filter(p => p.status === "Looking"), out = new Map(), taken = new Set();
    for (const x of rooms) { const l = S.links.find(l => l.room === x.r.id && HARD.includes(l.step)), p = l && ppl.find(p => p.id === l.person); if (p) { out.set(x.r.id, { p, f: fit(x.h, x.r, p, today), step: l.step, link: l }); taken.add(p.id); } }
    const R = rooms.filter(x => !out.has(x.r.id)), P = ppl.filter(p => !taken.has(p.id) && !S.links.some(l => l.person === p.id && HARD.includes(l.step)));
    const F = R.map(x => P.map(p => S.links.some(l => l.room === x.r.id && l.person === p.id && l.step === "Not a fit") ? null : fit(x.h, x.r, p, today)));
    if (R.length && P.length) { const called = (i, j) => S.links.find(l => l.room === R[i].r.id && l.person === P[j].id && l.step === "Called"); assign(F.map((row, i) => row.map((f, j) => f?.ok && f.score >= 45 ? f.score + (called(i, j) ? 6 : 0) : 0))).forEach((j, i) => { if (j >= 0) { const l = called(i, j); out.set(R[i].r.id, { p: P[j], f: F[i][j], step: l ? "Called" : "", link: l }); } }); }
    return rooms.map(x => { const from = !x.r.free || days(today, x.r.free) < 0 ? today : x.r.free; return { ...x, from, empty: x.r.free ? Math.max(0, days(x.r.free, today)) : 0, now: !x.r.free || days(today, x.r.free) <= 0, pick: out.get(x.r.id) || null }; }).sort((a, b) => days(b.from, a.from) || b.r.rent - a.r.rent);
  }

  /* Reads a pasted chat with simple rules, so it works without AI. */
  function read(t, today) {
    const o = { areas: [], needs: [], wont: [] }, low = t.toLowerCase(), iso = d => { const x = new Date(d * 864e5); return x.toISOString().slice(0, 10); };
    const nm = t.match(/(?:\b[Ii]['’]?m|\b[Ii] am|\b[Tt]his is|\b[Nn]ame is|\b[Nn]ame\s*[:\-])\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/) || t.match(/^\s*([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\s*:/m); if (nm) o.name = nm[1];
    const ph = t.match(/(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/); if (ph) o.phone = ph[0].trim();
    const bd = low.match(/(?:budget|rent|up ?to|max(?:imum)?|under|around|about)\D{0,18}(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/) || low.match(/\b(\d{2,3})\s*(k)\b/); if (bd) { let n = parseFloat(bd[1].replace(/,/g, "")); if (bd[2] || n < 300) n *= 1000; if (n >= 5000 && n <= 500000) o.budget = Math.round(n); }
    const M = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], dm = low.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/) , md = dm ? null : low.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})\b/), dd = dm ? [+dm[1], dm[2]] : md ? [+md[2], md[1]] : null;
    if (dd && dd[0] >= 1 && dd[0] <= 31) { let y = +today.slice(0, 4); const mk = y => y + "-" + String(M.indexOf(dd[1]) + 1).padStart(2, "0") + "-" + String(dd[0]).padStart(2, "0"); if (days(today, mk(y)) < -30) y++; o.move = mk(y); }
    else if (/\b(asap|immediately|immediate|right away|today)\b/.test(low)) o.move = today; else if (/\btomorrow\b/.test(low)) o.move = iso(D(today) + 1); else if (/next week/.test(low)) o.move = iso(D(today) + 7); else if (/next month/.test(low)) { let [y, m] = today.split("-").map(Number); if (++m > 12) { m = 1; y++; } o.move = y + "-" + String(m).padStart(2, "0") + "-01"; }
    const alias = { "hsr": "HSR Layout", "btm": "BTM Layout", "whitefield": "Whitefield", "sarjapur": "Sarjapura Road", "haralur": "Haralur Road", "manyata": "Manyata Tech Park", "ecity": "Electronic City", "e-city": "Electronic City", "marathalli": "Marathahalli", "mahadevapura": "Mahadevpura", "cv raman": "CV Raman Nagar" }, hit = [];
    for (const [k, a] of [...Object.keys(AREAS).map(a => [a.toLowerCase(), a]), ...Object.entries(alias)]) { const i = low.indexOf(k); if (i >= 0 && !hit.some(h => h[1] === a)) hit.push([i, a]); }
    for (const [i, a] of hit) { const before = low.slice(Math.max(0, i - 45), i).split(/[.\n;,]/).pop(); if (!o.office && /office|work|job|campus/.test(before)) o.office = a; else o.areas.push(a); }
    if (/\b(female|woman|girl|lady)\b/.test(low)) o.gender = "Woman"; else if (/\b(male|man|guy|boy)\b/.test(low)) o.gender = "Man";
    if (/\bno smok|without smok|non[- ]?smoking (home|flat|house|place)|can['’]?t stand smok|don['’]?t want smok/.test(low)) o.wont.push("Smoking");
    if (/non[- ]?smoker|(don['’]?t|do not|dont|never) smoke\b/.test(low)) o.smoke = "No"; else if (/\b(i smoke|smoker)\b/.test(low.replace(/no smokers?/g, ""))) o.smoke = "Yes";
    if (/non[- ]?veg/.test(low)) o.food = "Non-veg"; else if (/\b(pure )?veg(etarian|gie)?\b/.test(low)) o.food = "Veg"; if (/pure veg|veg(etarian)? (home|kitchen|only)/.test(low)) o.wont.push("Meat in the kitchen");
    if (/night shift|night owl|late (night|sleeper)|sleep late/.test(low)) o.hours = "Late"; else if (/early (riser|bird|morning)|sleep early|wake up early/.test(low)) o.hours = "Early";
    for (const [k, r] of [["Attached bathroom", /attached|own bath|private bath/], ["Balcony", /balcony/], ["AC", /\bac\b|air ?con/], ["Work desk", /\bdesk\b|wfh|work from home/]]) if (r.test(low)) o.needs.push(k);
    return o;
  }
  root.FH = { assign, AREAS, km, days, fit, plan, read, isOpen, live, rs, pl, STEPS };
})(typeof window === "undefined" ? globalThis : window);

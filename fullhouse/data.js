/* Starting points. Nothing here loads unless the person asks for it. */
(root => {
  const blank = () => ({ v: 1, me: "", homes: [], people: [], links: [], log: [], msgs: [] });
  // Homes shown on flent.in/homes on 26 Dec 2026: name, area, policy, rooms, open rooms, "from" rent, free from ("" = now).
  const PUBLIC = [["Raintree", "Hebbal", 0, 3, 1, 28000, "2027-01-23"], ["Granite Estate", "Bellandur", 0, 2, 1, 23000, "2027-01-17"], ["East Heights", "CV Raman Nagar", 1, 3, 1, 27000, "2027-01-01"], ["Alpha", "Haralur Road", 0, 3, 1, 26000, "2027-01-22"], ["Aerohome", "Sarjapura Road", 0, 3, 1, 34000, ""], ["Noir", "Bellandur", 0, 3, 2, 33000, ""], ["Modern Condo", "Kalyan Nagar", 0, 3, 1, 24000, ""], ["Oceanus", "Sarjapura Road", 0, 3, 1, 31000, ""], ["Vento", "Haralur Road", 0, 3, 1, 34000, "2027-02-07"], ["Majesty", "Richmond Town", 0, 3, 2, 40000, ""], ["Postcard", "Bellandur", 0, 3, 2, 35000, ""], ["Robin", "HSR Layout", 0, 1, 1, 41000, ""], ["Cove", "Bellandur", 1, 2, 1, 32000, ""], ["Inkwell", "Bellandur", 0, 3, 2, 37000, ""], ["Mosaic", "HSR Layout", 1, 2, 1, 34000, ""], ["Sparrow", "Richmond Town", 1, 2, 1, 33000, ""], ["Finch", "Bellandur", 0, 2, 1, 36500, ""], ["Upperwood", "Haralur Road", 0, 3, 1, 32000, "2026-12-31"], ["Velocity 53", "Koramangala", 0, 3, 1, 39000, "2027-02-02"], ["Skyview Duplex", "Richards Town", 0, 3, 1, 33000, "2027-01-10"], ["Ferns", "Mahadevpura", 0, 3, 1, 35500, "2027-01-26"], ["Vesper", "Mahadevpura", 0, 2, 1, 28000, ""], ["Regalia", "Sarjapura Road", 0, 3, 1, 32000, ""]];
  function publicHomes(today) { let h = 0, r = 0; return PUBLIC.map(([name, area, w, n, open, rent, free]) => ({ id: ++h, name, area, policy: w ? "Women only" : "Any", rooms: Array.from({ length: n }, (_, i) => { const o = i >= n - open; return { id: ++r, name: n === 1 ? "Whole home" : "Room " + (i + 1), rent, feat: [], state: o ? (free && free > today ? "notice" : "open") : "let", free: o ? free || today : "", unk: o && !free, res: null }; }) })); }

  const R = (name, job, smoke, food, hours, wont = []) => ({ name, job, smoke, food, hours, wont });
  function example(at) { // at(n) = the date n days from today. Every name below is made up.
    const S = blank(); let h = 0, r = 0, p = 0;
    const home = (name, area, policy, rooms) => S.homes.push({ id: ++h, name, area, policy, rooms: rooms.map(([rent, feat, x, d], i) => ({ id: ++r, name: rooms.length === 1 ? "Whole home" : "Room " + (i + 1), rent, feat: feat.map(k => ({ b: "Attached bathroom", y: "Balcony", a: "AC", d: "Work desk" })[k]), state: x === "open" ? "open" : d != null ? "notice" : "let", free: x === "open" ? at(d) : d != null ? at(d) : "", res: x === "open" ? null : x })) });
    home("Marigold", "Bellandur", "Any", [[34000, ["b", "d"], R("Aarav", "Data analyst", "No", "Veg", "Early", ["Smoking"])], [32000, ["b", "y", "d"], "open", -9], [30000, ["d"], R("Nikhil", "Designer", "No", "Non-veg", "Either")]]);
    home("Paper Boat", "HSR Layout", "Women only", [[36000, ["b", "a", "d"], R("Ishita", "Product manager", "No", "Veg", "Early")], [33000, ["b", "y"], R("Rhea", "Consultant", "No", "Veg", "Late"), 6]]);
    home("Tamarind", "Koramangala", "Any", [[41000, ["b", "y", "a", "d"], "open", -3], [38000, ["b", "d"], R("Kabir", "Founder", "Yes", "Non-veg", "Late")], [37000, ["b"], R("Dev", "Engineer", "No", "Non-veg", "Late")]]);
    home("Lantern", "Indiranagar", "Any", [[43000, ["b", "a", "d"], R("Meher", "Lawyer", "No", "Non-veg", "Early"), 14], [42000, ["b", "y"], R("Tara", "Writer", "No", "Veg", "Either")]]);
    home("Cloudberry", "Whitefield", "Any", [[27000, ["b", "d"], R("Sameer", "Tester", "No", "Veg", "Early", ["Meat in the kitchen"])], [26000, ["d"], "open", -16], [28000, ["b", "y", "d"], R("Arjun", "Engineer", "No", "Veg", "Early"), 21]]);
    home("Blue Door", "Kalyan Nagar", "Any", [[25000, ["b", "d"], R("Farah", "Marketer", "No", "Non-veg", "Either")], [24000, ["y", "d"], R("Leo", "Analyst", "Yes", "Non-veg", "Late")]]);
    const P = (name, gender, budget, d, areas, office, smoke, food, hours, needs = [], wont = [], note = "") => S.people.push({ id: ++p, name, phone: "", gender, budget, move: d == null ? "" : at(d), areas, office, smoke, food, hours, needs, wont, note, status: "Looking", added: at(-p) });
    P("Ananya Rao", "Woman", 35000, 7, ["HSR Layout"], "Bellandur", "No", "Veg", "Early", ["Attached bathroom"], ["Smoking"], "Shifting from Pune");
    P("Rohan Iyer", "Man", 31000, 2, ["Bellandur", "Sarjapura Road"], "Bellandur", "No", "Non-veg", "Either", ["Work desk"]);
    P("Vikram Shah", "Man", 45000, 1, ["Koramangala"], "Koramangala", "Yes", "Non-veg", "Late", ["AC"]);
    P("Sana Khan", "Woman", 45000, 19, ["Indiranagar", "Domlur"], "Domlur", "No", "Non-veg", "Early", ["Attached bathroom", "AC"]);
    P("Karthik N", "Man", 28000, 3, ["Whitefield"], "Marathahalli", "No", "Veg", "Early", ["Work desk"], ["Smoking"]);
    P("Divya Menon", "Woman", 30000, 22, ["Whitefield", "Brookefield"], "Brookefield", "No", "Veg", "Early", ["Balcony"]);
    P("Zoya Ali", "Woman", 40000, 20, ["Koramangala", "HSR Layout"], "Koramangala", "", "Non-veg", "", []);
    P("Harsh Gupta", "Man", 24000, 5, [], "Manyata Tech Park", "Yes", "Non-veg", "Late", []);
    P("Pooja Nair", "Woman", 33000, 4, ["Bellandur"], "Marathahalli", "No", "Veg", "Early", ["Attached bathroom", "Balcony"], ["Smoking"]);
    P("Imran Q", "Man", 0, null, ["Indiranagar"], "", "No", "", "", [], [], "Asked for photos, no reply yet");
    S.links.push({ room: 12, person: 6, step: "Called", at: at(-1) });
    return S;
  }
  root.FD = { blank, publicHomes, example };
})(typeof window === "undefined" ? globalThis : window);

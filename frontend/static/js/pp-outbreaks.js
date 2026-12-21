/* Outbreak map: points of findings over the inline SVG map of the regions.
 *
 * Reads one JSON (default /data/charts/outbreak_map.json):
 *   { meta, pathogens: [{id, label{cs,en}}], categories: [{id, label, color}],
 *     regions: {NUTS3: name}, records: [{id, pathogen, category, species,
 *     genotype, date | year, lat, lon, region, n_samples, source}] }
 *
 * Coordinates arrive already rounded by the generator (about 1 km); this script
 * never shows more precision than it got. Nothing is fetched from a third party:
 * the base map is the SVG in the page, so no tile server learns who reads it.
 *
 * Filters are built from the values present for the selected disease. A value
 * missing in a record counts as "not stated" and stays selectable, so a reader
 * can see how much of the data lacks the field instead of it silently vanishing.
 */
(function (window, document) {
  "use strict";

  var EN = (document.documentElement.lang || "").indexOf("en") === 0;
  var LANG = EN ? "en" : "cs";
  var LOCALE = EN ? "en-GB" : "cs-CZ";
  var SVGNS = "http://www.w3.org/2000/svg";

  // Projection of cz-map-svg.html: equirectangular with the cos(50.3°)
  // correction, fitted to the GISCO NUTS3 bounding box of Czechia
  // (lon 12.1002–18.8570, lat 48.5547–51.0547 → viewBox 0 0 1000 573.3).
  var LON0 = 12.100236, LAT0 = 51.054699, KX = 1000 / 6.756727, KY = 573.3 / 2.500028;
  var FULL = { x: 0, y: 0, w: 1000, h: 573 };

  var L = EN ? {
    all: "all", notStated: "not stated", shown: "Showing {n} of {total} findings ({s} samples)",
    shownOne: "Showing {n} of {total} findings", sample: "Sample / outbreak", date: "Date", year: "Year",
    category: "Category", species: "Species", genotype: "Genotype", subtype: "Subtype",
    region: "Region", samples: "Samples", source: "Source", precision: "Position rounded to about {km} km.",
    yearOnly: "year only (from the sample number)", none: "No finding matches the filters.",
    origin: "working data, not published", findings: "findings", close: "Close",
    place: "Municipality", district: "District", birds: "Birds in the holding / found", holding: "Holding",
    precOkres: "Position only by district: the point is in the district town.",
    precObec: "Position = centre of the municipality, not the exact place.",
    season: "season {a}/{b}", last: "Last confirmed", thisSeason: "Season {s}", prevSeason: "Season {s}",
    nFindings: "{n} findings", inRegions: "in {n} regions",
    checkTitle: "Cross-check against EU ADIS",
    checkCounts: "For {year} ADIS records {n} outbreaks ({parts}). This map has {ours} from the SVA tables.",
    checkSame: "The two agree.",
    checkDiff: "ADIS has {d} more.",
    checkNewer: "In the week from {w} ADIS reports {what}, after the last record in the SVA tables ({last}).",
    outbreak1: "1 outbreak", outbreakN: "{n} outbreaks",
    checkNote: "ADIS publishes no coordinates and no municipality, so this is a check of counts, not a layer of points.",
    checkSrc: "Source: EU ADIS (European Commission, DG SANTE), report of {created}, CC BY 4.0."
  } : {
    all: "vše", notStated: "neuvedeno", shown: "Zobrazeno {n} z {total} nálezů ({s} vzorků)",
    shownOne: "Zobrazeno {n} z {total} nálezů", sample: "Vzorek / ohnisko", date: "Datum", year: "Rok",
    category: "Kategorie", species: "Druh", genotype: "Genotyp", subtype: "Subtyp",
    region: "Kraj", samples: "Vzorků", source: "Zdroj", precision: "Poloha zaokrouhlená zhruba na {km} km.",
    yearOnly: "jen rok (z čísla vzorku)", none: "Filtrům neodpovídá žádný nález.",
    origin: "pracovní data, nezveřejněno", findings: "nálezů", close: "Zavřít",
    place: "Obec", district: "Okres", birds: "Ptáků v chovu / nalezeno", holding: "Chov",
    precOkres: "Poloha jen podle okresu: bod je v okresním městě.",
    precObec: "Poloha = střed obce, ne přesné místo.",
    season: "sezóna {a}/{b}", last: "Poslední potvrzení", thisSeason: "Sezóna {s}", prevSeason: "Sezóna {s}",
    nFindings: "{n} nálezů", inRegions: "v {n} krajích",
    checkTitle: "Kontrola proti EU ADIS",
    checkCounts: "Za rok {year} eviduje ADIS {n} ohnisek ({parts}). Tato mapa jich má z tabulek SVS {ours}.",
    checkSame: "Čísla se shodují.",
    checkDiff: "ADIS jich má o {d} víc.",
    checkNewer: "V týdnu od {w} hlásí ADIS {what}, tedy po posledním záznamu v tabulkách SVS ({last}).",
    outbreak1: "1 ohnisko", outbreak24: "{n} ohniska", outbreakN: "{n} ohnisek",
    checkNote: "ADIS nezveřejňuje souřadnice ani obec, proto je to kontrola počtů, ne další vrstva bodů.",
    checkSrc: "Zdroj: EU ADIS (Evropská komise, DG SANTE), přehled z {created}, CC BY 4.0."
  };
  var NONE = "__none__";

  function fmt(s, o) { return s.replace(/\{(\w+)\}/g, function (_, k) { return o[k]; }); }
  function txt(v) { return v && typeof v === "object" ? (v[LANG] || v.cs) : v; }
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  // Tokens are scoped to the dashboard wrapper, not :root — read them there.
  var tokenHost = null;
  function cssVar(name) {
    return getComputedStyle(tokenHost || document.documentElement).getPropertyValue("--pp-" + name).trim() || "#888";
  }
  function project(lon, lat) { return [(lon - LON0) * KX, (LAT0 - lat) * KY]; }
  function day(iso) { return iso ? new Date(iso).toLocaleDateString(LOCALE) : "—"; }
  // Czech counts one outbreak, two to four outbreaks, five outbreaks.
  function plural(n) {
    return fmt(n === 1 ? L.outbreak1 : (!EN && n < 5 ? L.outbreak24 : L.outbreakN), { n: n });
  }

  function init(root) {
    var src = root.getAttribute("data-src");
    fetch(src, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (doc) { build(root, doc); }, function () {
      root.querySelector("[data-pp-origin]").textContent =
        EN ? "The data file is not available." : "Datový soubor není k dispozici.";
    });
  }

  function build(root, doc) {
    tokenHost = root;
    var q = function (s) { return root.querySelector(s); };
    var mapBox = q("[data-obm-map]"), svg = mapBox.querySelector("svg");
    var tip = mapBox.querySelector(".pp-tooltip");
    var cats = {}; doc.categories.forEach(function (c) { cats[c.id] = c; });
    var regions = doc.regions || {};
    var roundKm = Math.max(1, Math.round((doc.meta.coordinate_rounding_deg || 0.01) * 111));

    var state = {
      pathogen: root.getAttribute("data-pathogen") || doc.pathogens[0].id,
      source: (doc.sources && doc.sources[0] && doc.sources[0].id) || "",
      cats: null, species: "", genotype: "", region: "", year: "", season: "", from: "", to: "",
      colorBy: "category", selected: null
    };
    var vb = { x: FULL.x, y: FULL.y, w: FULL.w, h: FULL.h };
    var charts = {};
    var autoSpecies = false;

    // ---- layers in the SVG
    var gPts = document.createElementNS(SVGNS, "g");
    gPts.setAttribute("class", "pp-obm__pts");
    svg.appendChild(gPts);
    svg.classList.add("pp-obm__svg");
    var regionPaths = svg.querySelectorAll("path[data-region]");

    // ---- pathogen switch
    var seg = q("[data-obm-pathogens]");
    doc.pathogens.forEach(function (p) {
      var b = el("button", { type: "button", "data-id": p.id }, txt(p.label));
      b.addEventListener("click", function () {
        state.pathogen = p.id; resetFilters(); renderControls(); update();
      });
      seg.appendChild(b);
    });

    function recs() {
      return doc.records.filter(function (r) {
        return r.pathogen === state.pathogen && (!state.source || r.source === state.source);
      });
    }
    // Season July–June: an avian-influenza wave spans the turn of the year.
    function seasonOf(r) {
      if (!r.date) return NONE;
      var y = +r.date.slice(0, 4), m = +r.date.slice(5, 7);
      var a = m >= 7 ? y : y - 1;
      return a + "/" + String(a + 1).slice(2);
    }
    function val(r, f) {
      if (f === "species") return (EN && r.species_en) || r.species || NONE;
      if (f === "year") return r.year ? String(r.year) : NONE;
      if (f === "season") return seasonOf(r);
      return r[f] || NONE;
    }
    function label(f, v) {
      if (v === NONE) return L.notStated;
      if (f === "region") return regions[v] ? txt(regions[v]) : v;
      if (f === "category") return cats[v] ? txt(cats[v].label) : v;
      return v;
    }

    function resetFilters() {
      state.cats = null;
      state.species = state.genotype = state.region = state.year = state.season = state.from = state.to = "";
      state.selected = null;
    }

    // ---- controls (rebuilt when the disease changes)
    function renderControls() {
      seg.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-id") === state.pathogen));
      });
      var rs = recs();
      var catBox = q("[data-obm-cats]"); catBox.innerHTML = "";
      var present = {};
      rs.forEach(function (r) { present[r.category] = (present[r.category] || 0) + 1; });
      state.cats = state.cats || Object.keys(present);
      // A category nobody supplied is no filter: hide it and colour by species.
      var known = Object.keys(present).filter(function (k) { return k !== "unknown"; });
      q(".pp-obm__chips").hidden = known.length === 0;
      if (!known.length && state.colorBy === "category") state.colorBy = "species";
      if (known.length && state.colorBy === "species" && autoSpecies) state.colorBy = "category";
      autoSpecies = !known.length;
      q("[data-obm-colorby]").value = state.colorBy;
      doc.categories.forEach(function (c) {
        if (!present[c.id]) return;
        var id = "obm-cat-" + c.id;
        var lab = el("label", { "for": id, "class": "pp-obm__chip" });
        var cb = el("input", { type: "checkbox", id: id, value: c.id });
        cb.checked = state.cats.indexOf(c.id) >= 0;
        cb.addEventListener("change", function () {
          state.cats = Array.prototype.map.call(catBox.querySelectorAll("input:checked"), function (i) { return i.value; });
          update();
        });
        var dot = el("span", { "class": "pp-obm__dot" });
        dot.style.background = cssVar(c.color);
        lab.appendChild(cb); lab.appendChild(dot);
        lab.appendChild(document.createTextNode(txt(c.label) + " (" + present[c.id] + ")"));
        catBox.appendChild(lab);
      });
      var srcSel = q("[data-obm-source]");
      if (srcSel && !srcSel.options.length) {
        (doc.sources || []).forEach(function (so) { srcSel.appendChild(el("option", { value: so.id }, txt(so.label))); });
        srcSel.closest("label").hidden = (doc.sources || []).length < 2;
      }
      if (srcSel) srcSel.value = state.source;
      var srcNote = q("[data-obm-sourcenote]"), so = (doc.sources || []).filter(function (x) { return x.id === state.source; })[0];
      if (srcNote) srcNote.textContent = so && so.note ? "· " + txt(so.note) : "";
      ["species", "genotype", "region", "year", "season"].forEach(function (f) {
        var s = q('[data-obm-f="' + f + '"]'), counts = {};
        rs.forEach(function (r) { var v = val(r, f); counts[v] = (counts[v] || 0) + 1; });
        s.innerHTML = "";
        s.appendChild(el("option", { value: "" }, L.all));
        Object.keys(counts).sort(function (a, b) {
          if (a === NONE) return 1; if (b === NONE) return -1;
          if (f === "season" || f === "year") return b.localeCompare(a);
          return label(f, a).localeCompare(label(f, b), LOCALE);
        }).forEach(function (v) {
          s.appendChild(el("option", { value: v }, label(f, v) + " (" + counts[v] + ")"));
        });
        s.value = state[f];
        s.disabled = Object.keys(counts).length < 2;
      });
      var dated = rs.some(function (r) { return r.date; });
      root.querySelectorAll("[data-obm-datewrap]").forEach(function (w) { w.hidden = !dated; });
      q('[data-obm-f="season"]').closest("label").hidden = !dated;
      q('[data-obm-f="year"]').closest("label").hidden = dated;
      q("[data-obm-timewrap]").hidden = !dated;
    }

    var srcSel0 = q("[data-obm-source]");
    if (srcSel0) srcSel0.addEventListener("change", function (e) {
      state.source = e.target.value; resetFilters(); renderControls(); update();
    });
    ["species", "genotype", "region", "year", "season", "from", "to"].forEach(function (f) {
      q('[data-obm-f="' + f + '"]').addEventListener("change", function (e) { state[f] = e.target.value; update(); });
    });
    q("[data-obm-colorby]").addEventListener("change", function (e) { state.colorBy = e.target.value; update(); });
    q("[data-obm-reset]").addEventListener("click", function () { resetFilters(); renderControls(); update(); });

    function filtered() {
      return recs().filter(function (r) {
        if (state.cats && state.cats.indexOf(r.category) < 0) return false;
        if (state.species && val(r, "species") !== state.species) return false;
        if (state.genotype && val(r, "genotype") !== state.genotype) return false;
        if (state.region && val(r, "region") !== state.region) return false;
        if (state.year && val(r, "year") !== state.year) return false;
        if (state.season && val(r, "season") !== state.season) return false;
        if (state.from && (!r.date || r.date < state.from)) return false;
        if (state.to && (!r.date || r.date > state.to)) return false;
        return true;
      });
    }

    // ---- colours: categories have fixed tokens; species/genotype get the
    // palette by frequency, beyond eight values grey, "not stated" hollow.
    function colourScale(rs) {
      if (state.colorBy === "category") {
        return function (r) { var c = cats[r.category]; return c && r.category !== "unknown" ? cssVar(c.color) : null; };
      }
      var counts = {};
      recs().forEach(function (r) { var v = val(r, state.colorBy); if (v !== NONE) counts[v] = (counts[v] || 0) + 1; });
      var order = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
      var map = {};
      order.forEach(function (v, i) { map[v] = i < 8 ? cssVar("series-" + (i + 1)) : cssVar("series-rest"); });
      return function (r) { var v = val(r, state.colorBy); return v === NONE ? null : map[v]; };
    }
    function legendItems(rs, colour) {
      var items = {}, out = [];
      rs.forEach(function (r) {
        var key = state.colorBy === "category" ? r.category : val(r, state.colorBy);
        if (!items[key]) items[key] = { key: key, n: 0, colour: colour(r) };
        items[key].n++;
      });
      for (var k in items) out.push(items[k]);
      out.sort(function (a, b) {
        if (a.colour === null) return 1; if (b.colour === null) return -1;
        return b.n - a.n;
      });
      return out;
    }

    // ---- points
    function radius() { return 5.5 * Math.pow(vb.w / FULL.w, 0.75); }
    function drawPoints(rs, colour) {
      gPts.innerHTML = "";
      var seen = {}, r0 = radius();
      // Same rounded position: fan the points out a little so none hides another.
      rs.forEach(function (r) {
        var p = project(r.lon, r.lat), key = r.lat + "," + r.lon;
        var k = seen[key] = (seen[key] || 0) + 1;
        if (k > 1) {
          var a = k * 2.4, d = r0 * 0.9 * Math.sqrt(k);
          p = [p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d];
        }
        var c = document.createElementNS(SVGNS, "circle");
        c.setAttribute("cx", p[0].toFixed(1)); c.setAttribute("cy", p[1].toFixed(1));
        c.setAttribute("r", r0.toFixed(2));
        var col = colour(r);
        c.setAttribute("class", "pp-obm__pt" + (col ? "" : " is-unknown") + (state.selected === r ? " is-selected" : ""));
        if (col) c.style.fill = col;
        c.__rec = r;
        gPts.appendChild(c);
      });
    }

    function describe(r) {
      var rows = [[L.sample, r.id]];
      rows.push(r.date ? [L.date, new Date(r.date).toLocaleDateString(LOCALE)] : [L.year, r.year ? r.year + " — " + L.yearOnly : L.notStated]);
      rows.push([L.category, label("category", r.category)]);
      rows.push([L.species, label("species", val(r, "species"))]);
      if (r.subtype) rows.push([L.subtype, r.subtype]);
      rows.push([L.genotype, label("genotype", val(r, "genotype"))]);
      if (r.place) rows.push([L.place, r.place]);
      if (r.district) rows.push([L.district, r.district]);
      rows.push([L.region, label("region", val(r, "region"))]);
      if (r.holding) rows.push([L.holding, r.holding]);
      else if (r.n_birds) rows.push([L.birds, r.n_birds.toLocaleString(LOCALE)]);
      if (r.n_samples > 1) rows.push([L.samples, String(r.n_samples)]);
      return rows;
    }

    gPts.addEventListener("pointermove", function (e) {
      var r = e.target.__rec;
      if (!r) { tip.style.display = "none"; return; }
      var box = mapBox.getBoundingClientRect();
      tip.textContent = r.id + (r.place ? " · " + r.place : "") + " · " + label("category", r.category) +
        (r.species ? " · " + label("species", val(r, "species")) : "") +
        (r.date ? " · " + new Date(r.date).toLocaleDateString(LOCALE) : (r.year ? " · " + r.year : ""));
      tip.style.display = "block";
      tip.style.left = Math.min(e.clientX - box.left + 12, box.width - tip.offsetWidth - 4) + "px";
      tip.style.top = (e.clientY - box.top + 12) + "px";
    });
    gPts.addEventListener("pointerleave", function () { tip.style.display = "none"; });

    function showDetail(r) {
      var box = q("[data-obm-detail]");
      box.innerHTML = "";
      if (!r) {
        box.appendChild(el("p", { "class": "pp-note" }, EN
          ? "Click a point for details."
          : "Kliknutím na bod zobrazíte podrobnosti."));
        return;
      }
      var dl = el("dl", { "class": "pp-obm__dl" });
      describe(r).forEach(function (row) { dl.appendChild(el("dt", null, row[0])); dl.appendChild(el("dd", null, row[1])); });
      box.appendChild(dl);
      box.appendChild(el("p", { "class": "pp-note" }, r.precision === "okres" ? L.precOkres
        : r.precision === "obec" ? L.precObec : fmt(L.precision, { km: roundKm })));
      var b = el("button", { type: "button", "class": "btn btn-sm btn-outline-secondary" }, L.close);
      b.addEventListener("click", function () { state.selected = null; update(); });
      box.appendChild(b);
    }

    // ---- zoom and pan (viewBox; no library)
    // Point size and the fan-out of coincident points follow the zoom, so they
    // are redrawn here rather than scaled.
    var last = null;
    function applyView() {
      svg.setAttribute("viewBox", [vb.x, vb.y, vb.w, vb.h].map(function (v) { return v.toFixed(1); }).join(" "));
      if (last) drawPoints(last.rs, last.colour);
      svg.classList.toggle("is-zoomed", vb.w < FULL.w - 1);
    }
    function zoom(f, cx, cy) {
      var w = Math.min(FULL.w, Math.max(FULL.w / 12, vb.w * f));
      var h = w * FULL.h / FULL.w;
      if (cx == null) { cx = vb.x + vb.w / 2; cy = vb.y + vb.h / 2; }
      vb.x = cx - (cx - vb.x) * (w / vb.w); vb.y = cy - (cy - vb.y) * (h / vb.h);
      vb.w = w; vb.h = h; clamp(); applyView();
    }
    function clamp() {
      vb.x = Math.min(Math.max(vb.x, FULL.x - vb.w * 0.2), FULL.w - vb.w * 0.8);
      vb.y = Math.min(Math.max(vb.y, FULL.y - vb.h * 0.2), FULL.h - vb.h * 0.8);
      if (vb.w >= FULL.w) { vb.x = 0; vb.y = 0; }
    }
    function svgPoint(e) {
      var b = svg.getBoundingClientRect();
      return [vb.x + (e.clientX - b.left) / b.width * vb.w, vb.y + (e.clientY - b.top) / b.height * vb.h];
    }
    root.querySelectorAll("[data-obm-zoom]").forEach(function (b) {
      b.addEventListener("click", function () {
        var a = b.getAttribute("data-obm-zoom");
        if (a === "reset") { vb = { x: 0, y: 0, w: FULL.w, h: FULL.h }; applyView(); }
        else zoom(a === "in" ? 0.6 : 1 / 0.6);
      });
    });
    svg.addEventListener("wheel", function (e) {
      e.preventDefault();
      var p = svgPoint(e);
      zoom(e.deltaY < 0 ? 0.8 : 1.25, p[0], p[1]);
    }, { passive: false });

    var drag = null;
    svg.addEventListener("pointerdown", function (e) {
      drag = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y, moved: false, target: e.target };
    });
    window.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
      if (!drag.moved) { drag.moved = true; svg.setPointerCapture && svg.setPointerCapture(e.pointerId); }
      var b = svg.getBoundingClientRect();
      vb.x = drag.vx - dx / b.width * vb.w; vb.y = drag.vy - dy / b.height * vb.h;
      clamp(); applyView();
    });
    window.addEventListener("pointerup", function () {
      if (drag && !drag.moved) {
        var t = drag.target;
        if (t.__rec) { state.selected = state.selected === t.__rec ? null : t.__rec; update(); }
        else if (t.hasAttribute && t.hasAttribute("data-region")) {
          var code = t.getAttribute("data-region");
          state.region = state.region === code ? "" : code;
          q('[data-obm-f="region"]').value = state.region;
          update();
        }
      }
      drag = null;
    });

    // ---- charts and table
    function datasetsBy(rs, keyOf, keys, colour) {
      var groups = legendItems(rs, colour);
      return groups.map(function (g) {
        var data = keys.map(function (k) {
          return rs.filter(function (r) {
            var gk = state.colorBy === "category" ? r.category : val(r, state.colorBy);
            return gk === g.key && keyOf(r) === k;
          }).length;
        });
        return {
          label: state.colorBy === "category" ? label("category", g.key) : label(state.colorBy, g.key),
          data: data, backgroundColor: g.colour || cssVar("border-strong"), borderWidth: 0
        };
      });
    }
    function drawChart(name, canvas, config) {
      if (!window.Chart) return;
      if (charts[name]) charts[name].destroy();
      charts[name] = new window.Chart(canvas, config);
    }
    function barConfig(labels, datasets, horizontal) {
      var grid = cssVar("grid"), text = cssVar("text-secondary");
      return {
        type: "bar",
        data: { labels: labels, datasets: datasets },
        options: {
          indexAxis: horizontal ? "y" : "x", responsive: true, maintainAspectRatio: false, animation: false,
          plugins: { legend: { display: datasets.length > 1, position: "bottom", labels: { color: text, boxWidth: 12 } } },
          scales: {
            x: { stacked: true, grid: { color: horizontal ? grid : "transparent" }, ticks: { color: text, precision: 0 } },
            y: { stacked: true, grid: { color: horizontal ? "transparent" : grid }, ticks: { color: text, precision: 0 } }
          }
        }
      };
    }
    function drawCharts(rs, colour) {
      var regionKeys = Object.keys(regions).filter(function (k) { return rs.some(function (r) { return r.region === k; }); });
      regionKeys.sort(function (a, b) {
        return rs.filter(function (r) { return r.region === b; }).length - rs.filter(function (r) { return r.region === a; }).length;
      });
      drawChart("regions", q("[data-obm-regions]"), barConfig(regionKeys.map(function (k) { return txt(regions[k]); }),
        datasetsBy(rs, function (r) { return r.region; }, regionKeys, colour), true));
      if (!q("[data-obm-timewrap]").hidden) {
        var months = [], dated = rs.filter(function (r) { return r.date; });
        if (dated.length) {
          var min = dated.reduce(function (m, r) { return r.date < m ? r.date : m; }, "9999").slice(0, 7);
          var max = dated.reduce(function (m, r) { return r.date > m ? r.date : m; }, "0000").slice(0, 7);
          for (var y = +min.slice(0, 4), m = +min.slice(5, 7); ; m++) {
            if (m > 12) { m = 1; y++; }
            var k = y + "-" + (m < 10 ? "0" : "") + m;
            months.push(k);
            if (k >= max) break;
          }
        }
        drawChart("time", q("[data-obm-time]"), barConfig(months.map(function (k) {
          return new Date(k + "-01").toLocaleDateString(LOCALE, { month: "short", year: "2-digit" });
        }), datasetsBy(dated, function (r) { return r.date.slice(0, 7); }, months, colour), false));
      }
    }
    function drawTable(rs) {
      var tb = q("[data-obm-tbody]"); tb.innerHTML = "";
      rs.forEach(function (r) {
        var tr = el("tr");
        [r.id, r.date ? new Date(r.date).toLocaleDateString(LOCALE) : (r.year || L.notStated),
          label("category", r.category), label("species", val(r, "species")),
          label("genotype", val(r, "genotype")), (r.place ? r.place + ", " : "") + label("region", val(r, "region"))
        ].forEach(function (v) { tr.appendChild(el("td", null, String(v))); });
        tb.appendChild(tr);
      });
    }
    q("[data-obm-csv]").addEventListener("click", function () {
      var head = ["id", "pathogen", "source", "date", "year", "category", "species", "subtype", "genotype",
        "place", "district", "region", "lat", "lon", "precision", "n_birds", "n_samples"];
      var lines = [head.join(",")].concat(filtered().map(function (r) {
        return head.map(function (h) {
          var v = r[h] == null ? "" : String(r[h]);
          return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
        }).join(",");
      }));
      var a = el("a", { href: URL.createObjectURL(new Blob([lines.join("\n") + "\n"], { type: "text/csv" })),
        download: "nalezy-" + state.pathogen + ".csv" });
      document.body.appendChild(a); a.click(); a.remove();
    });

    // ---- cross-check against EU ADIS (counts only; ADIS has no coordinates)
    function drawAdis() {
      var box = q("[data-obm-adis]");
      if (!box) return;
      var a = doc.adis;
      var groups = a && a.year.groups.filter(function (g) { return g.pathogen === state.pathogen; });
      if (!groups || !groups.length) { box.hidden = true; return; }
      box.hidden = false;
      box.innerHTML = "";
      var year = (a.year.period_end || "").slice(0, 4);
      var total = groups.reduce(function (s, g) { return s + g.n; }, 0);
      // Ours: only what came from the SVA tables, so the two count the same thing.
      var ours = doc.records.filter(function (r) {
        return r.pathogen === state.pathogen && r.source === "svs" && (r.date || "").slice(0, 4) === year;
      });
      var lastOurs = ours.concat(doc.records.filter(function (r) {
        return r.pathogen === state.pathogen && r.source === "svs" && r.date;
      })).reduce(function (m, r) { return !m || r.date > m ? r.date : m; }, "");
      box.appendChild(el("h3", { "class": "pp-obm__checkhead" }, L.checkTitle));
      var p = el("p");
      p.textContent = fmt(L.checkCounts, {
        year: year, n: total, ours: ours.length,
        parts: groups.map(function (g) { return txt(g.label) + " " + g.n; }).join(", ")
      }) + " " + (total === ours.length ? L.checkSame : fmt(L.checkDiff, { d: Math.abs(total - ours.length) }));
      box.appendChild(p);
      // Only when the whole ADIS week starts after our last record: a week that
      // contains it may well be reporting the very outbreaks the map already has.
      var wkN = a.week.groups.filter(function (g) { return g.pathogen === state.pathogen; })
        .reduce(function (s, g) { return s + g.n; }, 0);
      if (wkN && lastOurs && a.week.period_start > lastOurs) {
        box.appendChild(el("p", { "class": "pp-obm__checkwarn" }, fmt(L.checkNewer, {
          what: plural(wkN), w: day(a.week.period_start), last: day(lastOurs)
        })));
      }
      box.appendChild(el("p", { "class": "pp-note" }, L.checkNote + " " +
        fmt(L.checkSrc, { created: a.year.created ? new Date(a.year.created).toLocaleDateString(LOCALE) : "" })));
    }

    // ---- summary of the selected disease and source (ignores the filters)
    function drawStats() {
      var box = q("[data-obm-stats]");
      if (!box) return;
      box.innerHTML = "";
      var rs = recs().filter(function (r) { return r.date; });
      if (!rs.length) { box.hidden = true; return; }
      box.hidden = false;
      var last = rs.reduce(function (a, r) { return r.date > a.date ? r : a; });
      var now = seasonOf({ date: new Date().toISOString().slice(0, 10) });
      var prev = (+now.slice(0, 4) - 1) + "/" + now.slice(2, 4);
      function card(title, value, sub) {
        var d = el("div", { "class": "pp-obm__stat" });
        d.appendChild(el("div", { "class": "pp-obm__stat-title" }, title));
        d.appendChild(el("div", { "class": "pp-obm__stat-value" }, value));
        if (sub) d.appendChild(el("div", { "class": "pp-obm__stat-sub" }, sub));
        box.appendChild(d);
      }
      card(L.last, day(last.date),
        [last.place, label("category", last.category)].filter(Boolean).join(" · "));
      [now, prev].forEach(function (sn, i) {
        var inS = rs.filter(function (r) { return seasonOf(r) === sn; });
        var regs = {}; inS.forEach(function (r) { if (r.region) regs[r.region] = 1; });
        card(fmt(i ? L.prevSeason : L.thisSeason, { s: sn }), fmt(L.nFindings, { n: inS.length }),
          inS.length ? fmt(L.inRegions, { n: Object.keys(regs).length }) : "");
      });
    }

    // ---- one render pass
    function drawAll() {
      var rs = filtered(), colour = colourScale(rs), total = recs().length;
      var samples = rs.reduce(function (s, r) { return s + (r.n_samples || 1); }, 0);
      q("[data-obm-count]").textContent = rs.length
        ? fmt(samples !== rs.length ? L.shown : L.shownOne, { n: rs.length, total: total, s: samples })
        : L.none;
      last = { rs: rs, colour: colour };
      regionPaths.forEach(function (p) {
        p.classList.toggle("is-pinned", p.getAttribute("data-region") === state.region);
      });
      var leg = q("[data-obm-legend]"); leg.innerHTML = "";
      legendItems(rs, colour).forEach(function (it) {
        var row = el("div", { "class": "pp-obm__legrow" });
        var dot = el("span", { "class": "pp-obm__dot" + (it.colour ? "" : " is-unknown") });
        if (it.colour) dot.style.background = it.colour;
        row.appendChild(dot);
        row.appendChild(document.createTextNode(
          (state.colorBy === "category" ? label("category", it.key) : label(state.colorBy, it.key)) + " — " + it.n));
        leg.appendChild(row);
      });
      if (state.selected && rs.indexOf(state.selected) < 0) state.selected = null;
      showDetail(state.selected);
      drawCharts(rs, colour);
      drawTable(rs);
    }
    function update() { drawStats(); drawAdis(); drawAll(); applyView(); }  // applyView draws the points

    var title = doc.meta.title ? txt(doc.meta.title) : null;
    if (title) q("[data-obm-title]").textContent = title;
    // generated_at comes from the pipeline (chart_meta), `generated` from the
    // local prototype build; the page must read either.
    var gen = day(doc.meta.generated_at || doc.meta.generated || "");
    q("[data-pp-origin]").textContent = (doc.meta.prototype ? L.origin + " · " : "") +
      (gen !== "\u2014" ? (EN ? "built " : "sestaveno ") + gen : "");

    renderControls();
    update();

    // Theme switch: colours are read from CSS variables, so redraw.
    new MutationObserver(function () { renderControls(); update(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ["data-bs-theme"] });
  }

  function start() { document.querySelectorAll("[data-pp-outbreaks]").forEach(init); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})(window, document);

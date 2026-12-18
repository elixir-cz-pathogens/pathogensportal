/* Chart rendering for Pathogen Portal dashboards.
 *
 * Data source: static first, API as an enhancement.
 * On page load `/api/charts` is queried **once** to check whether the backend is up.
 * If it is, charts take fresh data from the database; if not (or the API does not
 * exist, as currently in production), they fall back to the committed JSON in
 * /data/charts/. The payload is byte-identical in both cases, so the fallback
 * changes only the URL, not the code. The site stays static and nothing breaks
 * without a running backend.
 *
 * Colours: all come from CSS variables in dashboards.css (--pp-*). Colours carried
 * in the JSON from generate_json.py are ignored; otherwise a generator in another
 * repository would determine the portal's look and every chart would differ.
 */
(function (window, document) {
  "use strict";

  var API_BASE = (window.PP_API_BASE || "").replace(/\/$/, "");
  var STATIC_DIR = "/data/charts/";
  var MAX_SERIES = 8; // number of palette slots = most series shown at once
  var LOCALE = (document.documentElement.lang || "").indexOf("en") === 0 ? "en-GB" : "cs-CZ";

  /* ---------------- Localisation ----------------
   * Data JSON files carry Czech labels and, since pathogensportal-db PPDB-77, English
   * ones in `*_en` fields (PPDB-77), which localizePayload prefers. This dictionary
   * covers the UI strings of this script and data files without `*_en` fields.
   */
  var EN = (document.documentElement.lang || "").indexOf("en") === 0;
  var CS_EN = {
    "Nové případy (týden)": "New cases (week)",
    "Úmrtí (týden)": "Deaths (week)",
    "Úmrtí": "Deaths",
    "Případy": "Cases",
    "Hospitalizace": "Hospitalisations",
    "Hospitalizovaní celkem": "Hospitalised, total",
    "JIP": "ICU",
    "UPV (plicní ventilace)": "Mechanical ventilation",
    "ECMO": "ECMO",
    "PCR pozitivita (%)": "PCR positivity (%)",
    "PCR testy": "PCR tests",
    "Antigenní testy": "Antigen tests",
    "Chřipka": "Influenza",
    "Kalendářní týden": "Calendar week",
    "% pozitivních vzorků": "% positive specimens",
    "% pozitivních testů": "% positive tests",
    " z ": " of ",
    " vzorků": " specimens",
    " testů": " tests",
    "7denní incidence / 100 000": "7-day incidence / 100,000",
    "Hospitalizační míra (%)": "Hospitalisation rate (%)",
    "Smrtnost (CFR %)": "Case fatality (CFR %)",
    "Bez očkování": "Unvaccinated",
    "Nedokončené očkování": "Incomplete vaccination",
    "Dokončené očkování": "Complete vaccination",
    "Posilující dávka": "Booster dose",
    "Influenza A (celkem)": "Influenza A (total)",
    "Coronavirus (sezónní)": "Coronavirus (seasonal)",
    "Potvrzené případy (kumulativní)": "Confirmed cases (cumulative)",
    "Potvrzená úmrtí (kumulativní)": "Confirmed deaths (cumulative)",
    "Úmrtí mezi potvrzenými případy (kumulativní)": "Deaths among confirmed cases (cumulative)",
    "Nově hlášené případy (den)": "Newly reported cases (day)",
    "Západní Afrika 2014–2016": "West Africa 2014–2016",
    "DRK 2012": "DRC 2012", "DRK 2018–2020": "DRC 2018–2020", "DRK 2020": "DRC 2020",
    "DRK 2025": "DRC 2025", "DRK 2026": "DRC 2026",
    "Praha + Stř. Čechy": "Prague + Central Bohemia",
    "Den od prvního hlášeného případu": "Day since first reported case",
    "den": "day",
    "Období": "Period",
    "Řady v grafu": "Series in the chart",
    "Zobrazit vše": "Show all",
    "Výchozí výběr": "Default selection",
    "Najednou lze zobrazit nejvýš": "At most",
    "řad.": "series can be shown at once.",
    "Posledních 12 měsíců": "Last 12 months",
    "změna hlášení": "change in reporting",
    "Celé období": "Whole period",
    "V tomto období graf nemá data.": "The chart has no data in this period.",
    "text sestavený automaticky z dat": "text composed automatically from the data",
    "text napsal jazykový model z údajů níže": "text written by a language model from the data below",
    "Tabulka": "Table",
    "Skrýt tabulku": "Hide table",
    "Data grafu v tabulce": "Chart data as a table",
    "živá data z databáze": "live data from the database",
    "statický snímek dat": "static data snapshot",
    "případů": "cases",
    "Celkem nakažených": "Total cases",
    "V nemocnici s chřipkou": "In hospital with influenza",
    "V nemocnici s covidem-19": "In hospital with COVID-19",
    "V nemocnici s RSV": "In hospital with RSV",
    "V nemocnici s ARI/ILI celkem": "In hospital with ARI/ILI, total",
    "Celkem úmrtí": "Total deaths",
    "Celkem testů": "Total tests",
    "Smrtnost (CFR)": "Case fatality (CFR)",
    "Diagnóza": "Diagnosis", "Kraj": "Region",
    /* Column names are deliberately plain language, not statistical. "Expected" and
       "Threshold" are correct terms, but readers would not know what they mean, and
       the page is read by epidemiologists and journalists alike. Definitions stay in
       the title attribute and on the Signals page. */
    "Nahlášeno": "Reported", "Obvykle bývá": "Usually", "Ještě v normě do": "Still normal up to",
    "Skóre překročení": "Exceedance score", "skóre překročení": "exceedance score",
    "nahlášeno": "reported", "obvykle bývá": "usually", "ještě v normě do": "still normal up to",
    "vzácná nemoc": "rare disease",
    "mimo dosavadní výskyt": "outside prior occurrence",
    "Řady nad očekávanou hladinou": "Series above the expected level",
    "Období ": "Period ",
    " · hodnoceno ": " · scored ",
    " řad (diagnóza × kraj) · ": " series (diagnosis × region) · ",
    " překročení": " exceedances",
    " z nich čekáme čistou náhodou": " of them expected by chance alone",
    "Žádná řada aktuálně nepřekračuje očekávanou hladinu.": "No series currently exceeds the expected level.",
    "Zobrazit všech ": "Show all ",
    "Zobrazit jen prvních ": "Show only the first ",
    "Kolik případů bylo za daný měsíc skutečně nahlášeno": "How many cases were actually notified in the given month",
    "Kolik případů tahle nemoc v tomhle kraji a ročním období mívá v běžném roce": "How many cases this disease usually has in this region and time of year in an ordinary year",
    "Do téhle hodnoty se počet ještě dá vysvětlit běžným kolísáním; nad ní začíná signál": "Up to this value the count can still be explained by ordinary fluctuation; a signal starts above it",
    "(nahlášeno − obvykle) / (mez normy − obvykle); 1 = právě na mezi normy": "(reported − usual) / (limit of normal − usual); 1 = exactly at the limit",
    "Celostátně": "Nationwide",
    "V žádném kraji tato diagnóza signál nemá.": "This diagnosis has no signal in any region.",
    "Data signálů se nepodařilo načíst.": "Signal data could not be loaded.",
    "k ": "as of ",
    "Data grafu se nepodařilo načíst": "Chart data could not be loaded",
    "Souhrnná data nejsou k dispozici.": "Summary data is not available.",
    "Souhrnná data se nepodařilo načíst.": "Summary data could not be loaded.",
    "Data mapy se nepodařilo načíst.": "Map data could not be loaded.",
    "Syfilis": "Syphilis",
    "Kapavka": "Gonorrhoea",
    "Venerický lymfogranulom": "Lymphogranuloma venereum",
    "Muži": "Men",
    "Ženy": "Women",
    "Tuberkulóza (A15–A19)": "Tuberculosis (A15–A19)",
    "Narození v ČR": "Born in Czechia",
    "Narození v zahraničí": "Born abroad",
    "Rok hlášení": "Year of notification",
    "Rok incidence": "Year of incidence",
    "na 100 000 obyvatel": "per 100,000 population",
    "na 100 000 mužů / žen": "per 100,000 men / women",
    "Signály se nepodařilo načíst": "Signals could not be loaded",
    "nelze rozhodnout": "cannot be decided",
    "v normě": "within the usual range",
    "nad obvyklou úrovní": "above the usual level",
    "nehodnotí se": "not assessed",
    "změna hlášení": "change in reporting",
    "hlášeno dosavadním způsobem": "reported the earlier way",
    "z hlášení EWS": "from EWS reports",
    "obvyklé rozpětí (2022 – červen 2025)": "usual range (2022 – June 2025)",
    " % z EWS": " % from EWS",
    ": hlášené případy za posledních 12 měsíců, část z hlášení EWS zvlášť, šedě obvyklé rozpětí let před EWS": ": reported cases over the last 12 months, the part from EWS reports shown separately, the usual range of the years before EWS in grey",
    "Víc než obvykle: mez normy je ": "More than usual: the usual range ends at ",
    ", obvykle bývá ": ", the usual level is ",
    "V krajích: ": "Regions: ",
    ", mez ": ", limit ",
    "V běžném rozpětí: mez normy je ": "Within the usual range, which ends at ",
    "Nad mezí jen v krajích: ": "Above the limit only in regions: ",
    "Nad mezí normy, ale jen díky hlášením EWS; nelze rozhodnout, jestli jde o skutečný nárůst.": "Above the usual range, but only thanks to EWS reports; whether it is a real rise cannot be decided.",
    "Nehodnotí se. EWS zachytil případy, které se dřív nehlásily: hlášených je ": "Not assessed. EWS captures cases that used to go unreported: there are ",
    "× víc než v minulých letech, převážně kvůli novému způsobu hlášení.": "× more reports than in previous years, mostly because of the new way of reporting.",
    "Nehodnotí se: srovnatelné historie je zatím málo": "Not assessed: there is not enough comparable history yet",
    " (minulé roky zkreslila epidemie)": " (an epidemic distorted the previous years)",
    "Zobrazit čísla v tabulce": "Show the figures in a table",
    "Měsíc ": "Month ",
    " · data ÚZIS k ": " · ÚZIS data as of ",
    "Stav": "State",
    ", z toho ": ", of which ",
    " nelze rozhodnout kvůli novému kanálu hlášení": " cannot be decided because of the new reporting channel",
    "Nárůst může být jen nový kanál hlášení — nelze rozhodnout": "The rise may be just the new reporting channel — cannot be decided",
    "Z toho novým kanálem": "Of which via the new channel",
    "z toho novým kanálem": "of which via the new channel",
    "Kolik z nahlášených případů přišlo novým kanálem hlášení (EWS), který funguje od července 2025 a v historii chybí": "How many of the reported cases arrived through the new reporting channel (EWS), which has operated since July 2025 and is absent from the history",
    "nelze rozhodnout — nový kanál hlášení": "cannot be decided — new reporting channel"
  };
  function tr(text) {
    if (!EN || text === null || text === undefined) return text;
    return CS_EN[text] !== undefined ? CS_EN[text] : text;
  }
  /** English text of a field: `<key>_en` from the data when present, else the dictionary. */
  function pickEn(obj, key) {
    var en = obj[key + "_en"];
    return en !== undefined && en !== null ? en : tr(obj[key]);
  }
  /**
   * Translates labels in the payload in place; called right after the data loads.
   * pathogensportal-db (PPDB-77) writes English next to the Czech fields (labels_en,
   * datasets[].label_en, x_title_en, unit_en, x_unit_en; diagnoza_nazev_en and
   * kraj_nazev_en in signals). Older data files lack them, so every field falls
   * back to the dictionary above.
   */
  function localizePayload(payload) {
    if (!EN || !payload) return payload;
    var renamed = {};
    (payload.datasets || []).forEach(function (d) {
      var en = pickEn(d, "label");
      renamed[d.label] = en;
      d.label = en;
    });
    // Counts behind positivity are keyed by series name, so they are translated with it.
    ["tests", "detections"].forEach(function (key) {
      var byLabel = payload[key];
      if (!byLabel || typeof byLabel !== "object") return;
      payload[key] = Object.keys(byLabel).reduce(function (out, label) {
        out[renamed[label] !== undefined ? renamed[label] : tr(label)] = byLabel[label];
        return out;
      }, {});
    });
    // Axis categories (age groups, regions, weeks) and map region names
    if (payload.labels_en) payload.labels = payload.labels_en;
    else if (Array.isArray(payload.labels)) payload.labels = payload.labels.map(tr);
    ["x_title", "x_unit", "unit", "method"].forEach(function (key) {
      if (payload[key]) payload[key] = pickEn(payload, key);
    });
    [payload.signals, payload.prebaselining].forEach(function (list) {
      (list || []).forEach(function (s) {
        if (s.diagnoza_nazev_en) s.diagnoza_nazev = s.diagnoza_nazev_en;
        if (s.kraj_nazev_en) s.kraj_nazev = s.kraj_nazev_en;
      });
    });
    return payload;
  }

  var nf = new Intl.NumberFormat(LOCALE);
  var nf1 = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });

  function fmt(value) {
    if (value === null || value === undefined || value === "") return "—";
    if (typeof value !== "number") return String(value);
    return Number.isInteger(value) ? nf.format(value) : nf1.format(value);
  }

  /* Expected level and threshold are shown as whole numbers: they are case counts,
     and a decimal place would suggest precision the model does not have.
     Some signals have an expected value below 1, some exactly 0. "Expected 0" is
     correct there: the model expects practically nothing, yet cases were observed.
     The threshold never drops below 1, so it is never rounded to zero.
     This does not apply to strength (score), where 18.9× vs 19× is a meaningful difference. */
  function fmtInt(value) {
    if (value === null || value === undefined || value === "") return "—";
    if (typeof value !== "number") return String(value);
    return nf.format(Math.round(value));
  }

  /* ---------------- Design tokens ---------------- */

  function tokens() {
    var probe = document.querySelector(".pp-viz") || document.body;
    var css = getComputedStyle(probe);
    function v(name, fallback) {
      return (css.getPropertyValue(name) || "").trim() || fallback;
    }
    var series = [];
    for (var i = 1; i <= MAX_SERIES; i++) {
      series.push(v("--pp-series-" + i, "#2a78d6"));
    }
    return {
      series: series,
      rest: v("--pp-series-rest", "#8b8a83"),
      surface: v("--pp-surface-raised", "#ffffff"),
      grid: v("--pp-grid", "#ebeae6"),
      text: v("--pp-text", "#0b0b0b"),
      textSecondary: v("--pp-text-secondary", "#52514e"),
      textMuted: v("--pp-text-muted", "#77766f"),
      seqLow: v("--pp-seq-low", "#cde2fb"),
      seqHigh: v("--pp-seq-high", "#104281")
    };
  }

  function withAlpha(hex, alpha) {
    var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
    if (!m) return hex;
    return (
      "rgba(" +
      parseInt(m[1], 16) + "," + parseInt(m[2], 16) + "," + parseInt(m[3], 16) +
      "," + alpha + ")"
    );
  }

  /* ---------------- Data source ---------------- */

  var apiIndexPromise = null;

  /** A single API availability query per page; the result is a Set of keys (or empty). */
  function apiIndex() {
    if (apiIndexPromise) return apiIndexPromise;
    // PR previews must render their own reviewed snapshot, not the shared staging DB.
    if (/^\/preview\/pr-\d+\//.test(window.location.pathname)) {
      apiIndexPromise = Promise.resolve(new Set());
      return apiIndexPromise;
    }
    apiIndexPromise = fetch(API_BASE + "/api/charts", { headers: { Accept: "application/json" } })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (body) {
        var keys = new Set();
        (body.charts || []).forEach(function (c) { keys.add(c.key); });
        return keys;
      })
      .catch(function () {
        return new Set(); // backend not running or endpoint missing -> use the static files
      });
    return apiIndexPromise;
  }

  function keyFromSrc(src) {
    return src.split("/").pop().replace(/\.json$/, "");
  }

  /** Returns { payload, origin: "api" | "static" }. */
  function loadChartData(src) {
    var key = keyFromSrc(src);
    return apiIndex().then(function (keys) {
      if (!keys.has(key)) return fetchStatic(src);
      return fetch(API_BASE + "/api/charts/" + encodeURIComponent(key))
        .then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
        .then(function (payload) { return { payload: localizePayload(payload), origin: "api" }; })
        .catch(function () { return fetchStatic(src); });
    });
  }

  function fetchStatic(src) {
    return fetch(src)
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (payload) { return { payload: localizePayload(payload), origin: "static" }; });
  }

  /* ---------------- Preparing data for rendering ---------------- */

  /**
   * Point value regardless of data shape. Series on a category axis are arrays of
   * numbers (with `null` for missing values); series on a numeric axis are {x, y}
   * objects. The rest of the code should not have to handle the difference.
   */
  function yOf(value) {
    if (typeof value === "number") return value;
    if (value && typeof value.y === "number") return value.y;
    return null;
  }

  function magnitude(dataset) {
    return (dataset.data || []).reduce(function (sum, value) {
      var y = yOf(value);
      return sum + Math.abs(y === null ? 0 : y);
    }, 0);
  }

  /**
   * Palette slot of each series at first render (-1 = switched off). Up to
   * MAX_SERIES every series is on; above that only the largest MAX_SERIES are.
   * No ninth colour is invented: the palette has eight validated slots and a ninth
   * hue would break distinguishability for colour-vision deficiencies. The reader
   * switches the others on in the series picker (PP-85).
   *
   * Size decides which series start on, but slots follow the original **order**,
   * so a colour belongs to a specific series, not to its rank.
   */
  function defaultSlots(datasets) {
    var on = datasets.map(function (_d, i) { return i; });
    if (datasets.length > MAX_SERIES) {
      on = on.slice().sort(function (a, b) { return magnitude(datasets[b]) - magnitude(datasets[a]); })
        .slice(0, MAX_SERIES);
    }
    var slots = datasets.map(function () { return -1; });
    var next = 0;
    datasets.forEach(function (_d, i) {
      if (on.indexOf(i) !== -1) slots[i] = next++;
    });
    return slots;
  }

  /**
   * First and last label index where any switched-on series has a value. Line
   * charts are trimmed to this range, so switching off the longest season or
   * outbreak does not leave the rest squeezed against an empty stretch of axis.
   */
  function dataExtent(datasets) {
    var first = Infinity;
    var last = -1;
    datasets.forEach(function (d) {
      (d.data || []).forEach(function (value, i) {
        if (yOf(value) === null) return;
        if (i < first) first = i;
        if (i > last) last = i;
      });
    });
    return last < 0 ? null : { first: first, last: last };
  }

  /**
   * Payload reduced to the series named in the card's `series` attribute ("1",
   * "0,2"). Each keeps the palette slot of its position in the JSON, so a series
   * has the same colour whether it shares a card or has one to itself. The mark
   * comes from the card: the per-series types in the JSON suit the combined chart.
   */
  function pickSeries(payload, spec, chartType) {
    if (!spec) return payload;
    var wanted = spec.split(",").map(function (s) { return parseInt(s, 10); });
    var datasets = [];
    (payload.datasets || []).forEach(function (d, i) {
      if (wanted.indexOf(i) !== -1) datasets.push(Object.assign({}, d, { type: chartType, ppFixedSlot: i }));
    });
    // A wrong index must not leave the card empty.
    return datasets.length ? Object.assign({}, payload, { datasets: datasets }) : payload;
  }

  /* ---------------- Period switch ----------------
   * One switch per page ({{< period-switch >}}) for every chart with
   * period="page": the last 12 months (default), a calendar year, or everything.
   * A chart is cut to the period rather than zoomed, so the Y axis, the end
   * labels and the table all describe what is shown.
   */
  var ISO_DATE = /^\d{4}-\d{2}(-\d{2})?$/;   // a day (weekly series) or a month (monthly series)
  var period = { value: "12m", charts: [] };

  /** First and last label index of the period, or null when no label falls in it. */
  function periodRange(labels, value) {
    var first = -1;
    var last = -1;
    var end = labels[labels.length - 1];
    // Twelve months back from the chart's own last date; ISO dates compare as text.
    var after = value === "12m" ? (parseInt(end.slice(0, 4), 10) - 1) + end.slice(4) : null;
    labels.forEach(function (label, i) {
      var inside = value === "all" ? true
        : after ? label > after
        : label.slice(0, 4) === value;
      if (!inside) return;
      if (first < 0) first = i;
      last = i;
    });
    return first < 0 ? null : { first: first, last: last };
  }

  /** Copy of the payload cut to the period; arrays keyed by series (test counts) too. */
  function inPeriod(payload, value) {
    var range = periodRange(payload.labels, value);
    function cut(list) {
      return range && Array.isArray(list) ? list.slice(range.first, range.last + 1) : [];
    }
    var out = Object.assign({}, payload, {
      labels: cut(payload.labels),
      datasets: (payload.datasets || []).map(function (d) {
        return Object.assign({}, d, { data: cut(d.data) });
      })
    });
    ["tests", "detections"].forEach(function (key) {
      var byLabel = payload[key];
      if (!byLabel || typeof byLabel !== "object") return;
      out[key] = Object.keys(byLabel).reduce(function (acc, label) {
        acc[label] = cut(byLabel[label]);
        return acc;
      }, {});
    });
    return out;
  }

  /** Buttons of the switch: built from the years the registered charts cover. */
  function buildPeriodSwitch() {
    var years = {};
    period.charts.forEach(function (chart) {
      chart.labels.forEach(function (label) { years[label.slice(0, 4)] = true; });
    });
    var options = [["12m", tr("Posledních 12 měsíců")]]
      .concat(Object.keys(years).sort().reverse().map(function (y) { return [y, y]; }))
      .concat([["all", tr("Celé období")]]);
    document.querySelectorAll("[data-pp-period]").forEach(function (root) {
      root.querySelector("[data-pp-period-options]").innerHTML = options.map(function (o) {
        return '<button type="button" class="pp-period__item" data-pp-period-value="' + o[0] +
          '" aria-pressed="' + (o[0] === period.value) + '">' + escapeHtml(o[1]) + "</button>";
      }).join("");
      root.hidden = false;
    });
  }

  function initPeriodSwitch() {
    document.querySelectorAll("[data-pp-period]").forEach(function (root) {
      // A page whose series are worth seeing whole starts on "all" (period-switch default="all").
      if (root.getAttribute("data-pp-period")) period.value = root.getAttribute("data-pp-period");
      root.addEventListener("click", function (event) {
        var btn = event.target.closest("[data-pp-period-value]");
        if (!btn || btn.getAttribute("data-pp-period-value") === period.value) return;
        period.value = btn.getAttribute("data-pp-period-value");
        document.querySelectorAll("[data-pp-period-value]").forEach(function (b) {
          b.setAttribute("aria-pressed", String(b.getAttribute("data-pp-period-value") === period.value));
        });
        period.charts.forEach(function (chart) { chart.redraw(); });
      });
    });
  }

  /** Sets colours and widths per the mark specs; ignores colours from the payload. */
  function styleDatasets(datasets, t, chartType) {
    return datasets.map(function (dataset, index) {
      var slot = typeof dataset.ppSlot === "number" ? dataset.ppSlot : index;
      var color = t.series[slot % t.series.length];
      var isBar = (dataset.type || chartType) === "bar";
      var styled = Object.assign({}, dataset, {
        borderColor: color,
        backgroundColor: dataset.fill || isBar ? withAlpha(color, isBar ? 1 : 0.1) : color,
        ppColor: color
      });
      if (isBar) {
        styled.borderWidth = 0;
        styled.borderRadius = { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 };
        styled.borderSkipped = "bottom";
        styled.maxBarThickness = 24;
        // 2px gap in the surface colour between adjacent bars instead of an outline
        styled.barPercentage = 0.86;
        styled.categoryPercentage = 0.86;
      } else {
        styled.borderWidth = 2;
        styled.tension = 0.3;
        // Sparse series: Chart.js draws a segment only between *adjacent* non-null
        // points, so a series like [28, null, null, 64] drew nothing and, with a zero
        // point radius, disappeared from the chart (visible only in the tooltip).
        // spanGaps bridges the gap; for cumulative series this is also correct, as
        // the curve does grow continuously between two reports.
        styled.spanGaps = true;
        // An isolated point (no neighbour to draw a line to) must be drawn on its
        // own, otherwise such a series would not be visible at all.
        styled.pointRadius = function (ctx) {
          var data = (ctx.dataset && ctx.dataset.data) || [];
          if (yOf(data[ctx.dataIndex]) === null) return 0;
          var before = ctx.dataIndex > 0 ? yOf(data[ctx.dataIndex - 1]) : null;
          var after = ctx.dataIndex < data.length - 1 ? yOf(data[ctx.dataIndex + 1]) : null;
          return before === null && after === null ? 2.5 : 0;
        };
        styled.pointHoverRadius = 4;
        styled.pointHoverBorderWidth = 2;
        styled.pointHoverBorderColor = t.surface; // ring in the surface colour
        styled.pointBackgroundColor = color;
        styled.borderJoinStyle = "round";
        styled.borderCapStyle = "round";
        styled.fill = dataset.fill ? { target: "origin" } : false;
      }
      return styled;
    });
  }

  /* ---------------- Chart.js plugins ---------------- */

  /**
   * Marks a change in reporting on the time axis: a dashed line where a record
   * of `meta.caveats` with action "break" takes effect. Opt-in per card
   * (breaks="true"), because the caveats describe a whole source and not every
   * chart of that source shows the affected series. Without the mark a step
   * caused by a new reporting channel reads as an outbreak.
   */
  var breaks = {
    id: "ppBreaks",
    afterDatasetsDraw: function (chart, _args, opts) {
      if (!opts || !opts.since || !opts.since.length) return;
      var labels = chart.data.labels || [];
      var area = chart.chartArea;
      var ctx = chart.ctx;
      opts.since.forEach(function (since) {
        // First label at or after the date; ISO dates and months compare as text.
        var index = -1;
        for (var i = 0; i < labels.length; i++) {
          if (String(labels[i]) >= since) { index = i; break; }
        }
        if (index < 1) return; // outside the period shown, or at its very start
        var x = chart.scales.x.getPixelForValue(index);
        if (x < area.left || x > area.right) return;
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([4, 4]);
        ctx.moveTo(x, area.top);
        ctx.lineTo(x, area.bottom);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = opts.color;
        ctx.stroke();
        ctx.font = "11px " + opts.font;
        ctx.fillStyle = opts.color;
        ctx.textBaseline = "top";
        // The label goes to the side with more room.
        var right = x - area.left < 110;
        ctx.textAlign = right ? "left" : "right";
        ctx.fillText(opts.label, x + (right ? 6 : -6), area.top + 2);
        ctx.restore();
      });
    }
  };

  /** Vertical crosshair under the cursor, for reading several series at one point. */
  var crosshair = {
    id: "ppCrosshair",
    afterDatasetsDraw: function (chart, _args, opts) {
      var active = chart.tooltip && chart.tooltip.getActiveElements();
      if (!active || !active.length) return;
      var x = active[0].element.x;
      var area = chart.chartArea;
      var ctx = chart.ctx;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, area.top);
      ctx.lineTo(x, area.bottom);
      ctx.lineWidth = 1;
      ctx.strokeStyle = opts.color;
      ctx.stroke();
      ctx.restore();
    }
  };

  /**
   * Value at the end of a line. Labels are **not** pushed apart: if they would
   * overlap, none are shown and identity is carried by the legend and tooltip.
   */
  var endLabels = {
    id: "ppEndLabels",
    afterDatasetsDraw: function (chart, _args, opts) {
      if (!opts || !opts.enabled) return;
      var placed = [];
      chart.data.datasets.forEach(function (dataset, i) {
        if ((dataset.type || chart.config.type) === "bar" || !chart.isDatasetVisible(i)) return;
        var meta = chart.getDatasetMeta(i);
        for (var p = meta.data.length - 1; p >= 0; p--) {
          var value = yOf(dataset.data[p]);
          if (value !== null) {
            placed.push({ x: meta.data[p].x, y: meta.data[p].y, value: value });
            break;
          }
        }
      });
      if (placed.length < 1) return;
      var sorted = placed.slice().sort(function (a, b) { return a.y - b.y; });
      for (var k = 1; k < sorted.length; k++) {
        if (Math.abs(sorted[k].y - sorted[k - 1].y) < 14) return; // collision -> no labels
      }
      var ctx = chart.ctx;
      ctx.save();
      ctx.font = "600 11px " + opts.font;
      ctx.fillStyle = opts.color;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      placed.forEach(function (point) {
        ctx.fillText(fmt(point.value), point.x + 8, point.y);
      });
      ctx.restore();
    }
  };

  /* ---------------- Chart ---------------- */

  /** Thin date ticks after fitting the plot, keeping both endpoints and all data. */
  function fitDateTicks(scale) {
    var ticks = scale.ticks;
    if (ticks.length < 2 || scale.width <= 0) return;
    var ctx = scale.ctx;
    ctx.save();
    ctx.font = Chart.helpers.toFont(scale.options.ticks.font, Chart.defaults.font).string;
    var widths = ticks.map(function (tick) { return ctx.measureText(tick.label).width; });
    ctx.restore();
    // Category bars reserve half a category at either end; line charts do not.
    var range = scale.max - scale.min + (scale.options.offset ? 1 : 0);
    for (var count = Math.min(12, ticks.length); count >= 2; count--) {
      var indices = [];
      for (var i = 0; i < count; i++) {
        indices.push(Math.round(i * (ticks.length - 1) / (count - 1)));
      }
      var fits = indices.every(function (index, slot) {
        if (!slot) return true;
        var prev = indices[slot - 1];
        var distance = (ticks[index].value - ticks[prev].value) * scale.width / range;
        return distance >= (widths[prev] + widths[index]) / 2 + 8;
      });
      if (fits || count === 2) {
        scale.ticks = indices.map(function (index) { return ticks[index]; });
        return;
      }
    }
  }

  /**
   * Positivity in the tooltip: "12.3 % (123 of 1,000 samples)". A percentage from 10
   * and from 10,000 samples looks the same on the axis; the counts show how much to trust it.
   * JSON without `tests`/`detections` (all other charts) leaves the tooltip unchanged.
   */
  function positivityDetail(payload, item) {
    if (!payload || !payload.tests || !payload.detections) return "";
    var tests = (payload.tests[item.dataset.label] || [])[item.dataIndex];
    var found = (payload.detections[item.dataset.label] || [])[item.dataIndex];
    if (typeof tests !== "number" || typeof found !== "number") return "";
    var noun = /test/.test(payload.unit || "") ? tr(" testů") : tr(" vzorků");
    return " % (" + fmt(found) + tr(" z ") + fmt(tests) + noun + ")";
  }

  function baseOptions(t, datasets, chartType, payload) {
    var multi = ((payload && payload.datasets) || []).length > 1;
    // Numeric X axis: distance on the axis matches the value, not the label order.
    // Without it, a trajectory comparison draws day 0→4 as wide as 59→85
    // and the curve slopes, the one thing the chart is meant to show, mean nothing.
    var linearX = payload && payload.x_scale === "linear";
    var dateX = !linearX && payload && Array.isArray(payload.labels) && payload.labels.length > 0 &&
      payload.labels.every(function (label) { return /^\d{4}-\d{2}-\d{2}$/.test(label); });
    var xUnit = (payload && payload.x_unit) || "";
    var logY = payload && payload.y_scale === "logarithmic";
    var lineCount = datasets.filter(function (d) {
      return (d.type || chartType) !== "bar";
    }).length;
    // Only line charts are trimmed: bar categories (age bands, regions) are not a
    // time axis, and an empty category there is information, not padding.
    var extent = chartType === "line" && !linearX && Array.isArray(payload.labels)
      ? dataExtent(datasets)
      : null;
    return {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { right: lineCount ? 52 : 4, top: 4 } },
      // "index" pairs points by array position, which works on a category axis
      // where all series share labels. On a numeric axis each series has its own
      // points, so one tooltip would mix day 5 of one epidemic with day 88 of
      // another. There the nearest point along the X axis is used instead.
      interaction: linearX
        ? { mode: "nearest", axis: "x", intersect: false }
        : { mode: "index", intersect: false },
      plugins: {
        // The series picker above the plot is the legend; a single series needs
        // none, the card title names it.
        legend: { display: false },
        tooltip: {
          backgroundColor: t.text,
          titleColor: t.surface,
          bodyColor: t.surface,
          padding: 10,
          cornerRadius: 6,
          usePointStyle: true,
          displayColors: multi,
          callbacks: {
            title: linearX
              ? function (items) {
                  return (xUnit ? xUnit + " " : "") + fmt(items[0].parsed.x);
                }
              : undefined,
            label: function (item) {
              return " " + item.dataset.label + ": " + fmt(item.parsed.y) + positivityDetail(payload, item);
            }
          }
        },
        ppCrosshair: { color: t.grid },
        ppBreaks: {
          since: payload && payload.ppBreaks,
          label: tr("změna hlášení"),
          color: t.textSecondary,
          font: getComputedStyle(document.body).fontFamily
        },
        ppEndLabels: {
          enabled: lineCount > 0 && lineCount <= 4,
          color: t.textMuted,
          font: getComputedStyle(document.body).fontFamily
        }
      },
      scales: {
        x: {
          // Explicit category type preserves the label lookup callback. An
          // undefined type can leave Chart.js with numeric index tick labels.
          type: linearX ? "linear" : "category",
          bounds: linearX ? "data" : undefined,
          // Category min/max are label indices.
          min: extent ? extent.first : undefined,
          max: extent ? extent.last : undefined,
          title: payload && payload.x_title
            ? { display: true, text: payload.x_title, color: t.textMuted, padding: { top: 6 } }
            : undefined,
          grid: { display: false },
          border: { color: t.grid },
          // Auto-skip runs before the final plot width is known. In narrow line
          // charts, the end-value gutter can then leave the chosen dates overlapping.
          afterFit: dateX ? fitDateTicks : undefined,
          ticks: {
            color: t.textMuted,
            // Measure the actual last date too, so fit() reserves its edge padding.
            maxTicksLimit: dateX ? undefined : 12,
            maxRotation: 0,
            autoSkip: !dateX
          }
        },
        y: {
          // A logarithmic axis suits series compared across orders of magnitude;
          // on a linear axis the smaller ones would be flattened to zero. The curve
          // slope then also reflects the *rate* of growth, not the absolute count.
          type: logY ? "logarithmic" : undefined,
          beginAtZero: !logY, // log(0) is undefined; the axis starts at the smallest value
          grid: { color: t.grid, drawTicks: false },
          border: { display: false },
          ticks: {
            color: t.textMuted,
            padding: 8,
            // Logarithmic minor ticks cluster near each decade. Label only
            // powers of ten so normal-size text stays readable on short plots.
            callback: function (v, index, ticks) {
              return logY && !ticks[index].major ? "" : fmt(v);
            }
          }
        }
      }
    };
  }

  /**
   * The table shows the same series as the chart: only those switched on in the
   * series picker, each with its chart colour.
   */
  function buildTable(payload, datasets) {
    var head = ['<tr><th scope="col">' + escapeHtml(payload.x_title || tr("Období")) + "</th>"];
    datasets.forEach(function (d, i) {
      var label = d.label || "Řada " + (i + 1);
      head.push(
        '<th scope="col"><span class="pp-swatch" style="background:' +
        d.ppColor + '"></span>' + escapeHtml(label) + "</th>"
      );
    });
    head.push("</tr>");

    var rows;
    if (payload.x_scale === "linear") {
      // Without shared labels, rows are built from the union of x values of all
      // series and each value is looked up by x: the series are not aligned on a
      // common axis, each carries only its own points.
      var xs = [];
      datasets.forEach(function (d) {
        (d.data || []).forEach(function (point) {
          if (point && xs.indexOf(point.x) === -1) xs.push(point.x);
        });
      });
      xs.sort(function (a, b) { return a - b; });
      var unit = payload.x_unit ? payload.x_unit + " " : "";
      rows = xs.map(function (x) {
        var cells = ['<tr><th scope="row">' + escapeHtml(unit + fmt(x)) + "</th>"];
        datasets.forEach(function (d) {
          var hit = (d.data || []).filter(function (p) { return p && p.x === x; })[0];
          cells.push("<td>" + fmt(hit ? hit.y : null) + "</td>");
        });
        return cells.join("") + "</tr>";
      });
    } else {
      rows = (payload.labels || []).map(function (label, row) {
        // A period where none of the shown series has a value is left out.
        var empty = datasets.every(function (d) { return yOf((d.data || [])[row]) === null; });
        if (empty) return "";
        var cells = ['<tr><th scope="row">' + escapeHtml(String(label)) + "</th>"];
        datasets.forEach(function (d) {
          cells.push("<td>" + fmt((d.data || [])[row]) + "</td>");
        });
        return cells.join("") + "</tr>";
      });
    }

    return (
      '<table class="pp-table"><caption class="visually-hidden">' + tr("Data grafu v tabulce") + '</caption>' +
      "<thead>" + head.join("") + "</thead><tbody>" + rows.join("") + "</tbody></table>"
    );
  }

  function escapeHtml(value) {
    return value.replace(/[&<>"]/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch];
    });
  }

  function setOrigin(root, origin) {
    var el = root.querySelector("[data-pp-origin]");
    if (!el) return;
    var live = origin === "api";
    el.classList.toggle("pp-origin--live", live);
    el.textContent = live ? tr("živá data z databáze") : tr("statický snímek dat");
  }

  function showError(root, message) {
    var plot = root.querySelector(".pp-card__plot");
    if (plot) {
      plot.innerHTML = '<div class="pp-error"><span aria-hidden="true">⚠</span><span>' +
        escapeHtml(message) + "</span></div>";
      plot.style.height = "auto";
    }
  }

  /* ---------------- Series picker (PP-85) ----------------
   * One toggle button per series above the plot; it replaces the Chart.js legend,
   * which could hide a series too, but nobody found out it was clickable. Hidden
   * series are left out of the chart data altogether, so both axes rescale to
   * what is left. The selection lives only as long as the page.
   */

  /** Builds the picker into the card (before the plot) and returns its element. */
  function seriesPicker(root, payload) {
    var picker = document.createElement("div");
    picker.className = "pp-series";
    picker.setAttribute("role", "group");
    picker.setAttribute("aria-label", tr("Řady v grafu"));
    var html = (payload.datasets || []).map(function (d, i) {
      return '<button type="button" class="pp-series__item" data-pp-series="' + i + '" aria-pressed="true">' +
        '<span class="pp-series__swatch" aria-hidden="true"></span>' +
        escapeHtml(String(d.label || "Řada " + (i + 1))) + "</button>";
    });
    if (payload.datasets.length > 2) {
      html.push('<button type="button" class="pp-btn pp-series__reset" data-pp-series-reset>' +
        tr(payload.datasets.length > MAX_SERIES ? "Výchozí výběr" : "Zobrazit vše") + "</button>");
    }
    if (payload.datasets.length > MAX_SERIES) {
      html.push('<span class="pp-series__hint">' + tr("Najednou lze zobrazit nejvýš") + " " + MAX_SERIES +
        " " + tr("řad.") + "</span>");
    }
    picker.innerHTML = html.join("");
    var plot = root.querySelector(".pp-card__plot");
    plot.parentNode.insertBefore(picker, plot);
    return picker;
  }

  function renderChart(root) {
    var canvas = root.querySelector("canvas");
    var src = root.dataset.src;
    var instance = null;
    var slots = null;     // palette slot per series, -1 = switched off
    var initial = null;
    var picker = null;

    var followsPeriod = false; // set once the data is known to have ISO date labels
    var emptyNote = null;

    /** Palette slot of a switched-on series; a series picked by `series` keeps its own. */
    function colourSlot(payload, i) {
      var fixed = payload.datasets[i].ppFixedSlot;
      return typeof fixed === "number" ? fixed : slots[i];
    }

    function shown(payload, t, chartType) {
      var on = (payload.datasets || []).map(function (d, i) {
        return slots[i] < 0 ? null : Object.assign({}, d, { ppSlot: colourSlot(payload, i) });
      }).filter(Boolean);
      return styleDatasets(on, t, chartType);
    }

    /** `rebuild` recreates the chart (theme change); otherwise it is updated in place. */
    function draw(full, rebuild) {
      var t = tokens();
      var chartType = root.dataset.type || "line";
      var payload = followsPeriod ? inPeriod(full, period.value) : full;
      var datasets = shown(payload, t, chartType);
      var options = baseOptions(t, datasets, chartType, payload);
      if (instance && !rebuild) {
        instance.data.labels = payload.labels;
        instance.data.datasets = datasets;
        instance.options = options;
        instance.update();
      } else {
        if (instance) instance.destroy();
        instance = new Chart(canvas, {
          type: chartType,
          data: { labels: payload.labels, datasets: datasets },
          options: options,
          plugins: [crosshair, endLabels, breaks]
        });
      }

      // A year the series does not reach: say so instead of showing bare axes.
      var empty = followsPeriod && !payload.labels.length;
      if (empty && !emptyNote) {
        emptyNote = document.createElement("p");
        emptyNote.className = "pp-card__empty";
        emptyNote.textContent = tr("V tomto období graf nemá data.");
        root.querySelector(".pp-card__plot").appendChild(emptyNote);
      }
      if (emptyNote) emptyNote.hidden = !empty;

      var tableWrap = root.querySelector(".pp-table-wrap");
      if (tableWrap) tableWrap.innerHTML = buildTable(payload, datasets);
      if (picker) syncPicker(full, t);
    }

    function syncPicker(payload, t) {
      var count = slots.filter(function (s) { return s >= 0; }).length;
      picker.querySelectorAll("[data-pp-series]").forEach(function (btn) {
        var index = +btn.getAttribute("data-pp-series");
        var on = slots[index] >= 0;
        var slot = colourSlot(payload, index);
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        btn.style.setProperty("--pp-series-color", on ? t.series[slot % t.series.length] : "transparent");
        // A ninth series has no colour left in the palette.
        btn.disabled = !on && count >= MAX_SERIES;
      });
      var reset = picker.querySelector("[data-pp-series-reset]");
      if (reset) reset.disabled = slots.join() === initial.join();
    }

    function toggleSeries(payload, index) {
      if (slots[index] >= 0) {
        // The last series stays on: an empty chart says nothing.
        if (slots.filter(function (s) { return s >= 0; }).length === 1) return;
        slots[index] = -1;
      } else {
        var used = slots.filter(function (s) { return s >= 0; });
        for (var free = 0; used.indexOf(free) !== -1; free++);
        slots[index] = free;
      }
      draw(payload);
    }

    var done = loadChartData(src)
      .then(function (result) {
        var payload = pickSeries(result.payload, root.dataset.series, root.dataset.type || "line");
        if (root.dataset.breaks === "true") {
          payload = Object.assign({}, payload, {
            ppBreaks: ((payload.meta || {}).caveats || [])
              .filter(function (c) { return c.action === "break" && c.since; })
              .map(function (c) { return String(c.since); })
          });
        }
        var skeleton = root.querySelector(".pp-skeleton");
        if (skeleton) skeleton.remove();
        setOrigin(root, result.origin);
        initial = defaultSlots(payload.datasets || []);
        slots = initial.slice();
        // Without a switch on the page the chart would be stuck on the default period.
        followsPeriod = root.dataset.period === "page" && !!document.querySelector("[data-pp-period]") &&
          Array.isArray(payload.labels) && payload.labels.length > 0 &&
          payload.labels.every(function (label) { return ISO_DATE.test(label); });
        if (followsPeriod) {
          period.charts.push({ labels: payload.labels, redraw: function () { draw(payload); } });
          buildPeriodSwitch();
        }
        if ((payload.datasets || []).length > 1) {
          picker = seriesPicker(root, payload);
          picker.addEventListener("click", function (event) {
            var btn = event.target.closest("button");
            if (!btn || btn.disabled) return;
            if (btn.hasAttribute("data-pp-series-reset")) {
              slots = initial.slice();
              draw(payload);
            } else {
              toggleSeries(payload, +btn.getAttribute("data-pp-series"));
            }
          });
        }
        draw(payload, true);
        onThemeChange(function () { draw(payload, true); });
      })
      .catch(function (err) {
        var skeleton = root.querySelector(".pp-skeleton");
        if (skeleton) skeleton.remove();
        showError(root, tr("Data grafu se nepodařilo načíst") + " (" + err.message + ").");
      });

    var toggle = root.querySelector("[data-pp-table-toggle]");
    if (toggle) {
      toggle.addEventListener("click", function () {
        var wrap = root.querySelector(".pp-table-wrap");
        var open = wrap.getAttribute("data-open") === "true";
        wrap.setAttribute("data-open", open ? "false" : "true");
        toggle.setAttribute("aria-expanded", open ? "false" : "true");
        toggle.textContent = open ? tr("Tabulka") : tr("Skrýt tabulku");
      });
    }
    return done;
  }

  /* ---------------- Comment above a chart ----------------
   * {{< comment >}}: a short text on the latest data, shown as it arrives from
   * pathogensportal-db — nothing is worded or computed here. `comment.origin`
   * says whether a template or a language model wrote it; the list under the
   * text gives the facts behind each sentence. Same data shape and markup as the
   * comments of the respiratory blocks (pp-resp.js), which draw theirs from the
   * block's own JSON.
   */
  function renderComment(root) {
    var lang = EN ? "en" : "cs";
    function field(name) { return root.querySelector('[data-f="' + name + '"]'); }
    return loadChartData(root.dataset.src)
      .then(function (result) {
        return window.ppLLM ? window.ppLLM.apply(result.payload).then(function () { return result; }) : result;
      })
      .then(function (result) {
        var block = ((result.payload || {}).blocks || {})[root.getAttribute("data-pp-comment")];
        // An older data release without this block: the page looks as it did before.
        if (!block || !block.comment || !block.facts) { root.remove(); return; }
        var comment = block.comment;
        var values = block.facts.values || {};
        var byId = {};
        (block.facts.facts || []).forEach(function (f) { byId[f.id] = f; });
        function filled(text) {
          return text.replace(/\{(\w+)\}/g, function (_match, key) { return values[key] ? values[key][lang] : ""; });
        }
        field("eyebrow").textContent = block.period ? block.period[lang] : "";
        field("badge").textContent = tr(comment.origin === "template"
          ? "text sestavený automaticky z dat" : "text napsal jazykový model z údajů níže");
        field("comment").textContent = comment[lang];
        field("sources").innerHTML = (comment.sentences || []).map(function (s) {
          return "<li><span>" + escapeHtml(s[lang]) + "</span><ul>" + (s.facts || []).map(function (id) {
            return byId[id] ? "<li>" + escapeHtml(filled(byId[id][lang])) + "</li>" : "";
          }).join("") + "</ul></li>";
        }).join("");
        root.hidden = false;
      })
      .catch(function () { root.remove(); });
  }

  /* ---------------- Stat tiles ---------------- */

  var STAT_FIELDS = [
    { key: "celkem_nakazenych", label: "Celkem nakažených", slot: 1 },
    { key: "celkem_umrti", label: "Celkem úmrtí", slot: 8 },
    { key: "celkem_testu", label: "Celkem testů", slot: 3 },
    { key: "cfr_pct", label: "Smrtnost (CFR)", slot: 2, suffix: " %" },
    // esurv_summary.json — daily ÚZIS e-surveillance: patients in hospital on the day
    { key: "hosp_aktualne_chripka", label: "V nemocnici s chřipkou", slot: 1 },
    { key: "hosp_aktualne_covid19", label: "V nemocnici s covidem-19", slot: 2 },
    { key: "hosp_aktualne_rsv", label: "V nemocnici s RSV", slot: 3 },
    { key: "hosp_aktualne_ari_ili", label: "V nemocnici s ARI/ILI celkem", slot: 8 }
  ];

  function renderStats(root) {
    return loadChartData(root.dataset.src)
      .then(function (result) {
        var data = result.payload;
        var t = tokens();
        var tiles = STAT_FIELDS.filter(function (field) {
          return data[field.key] !== undefined && data[field.key] !== null;
        }).map(function (field) {
          return (
            '<div class="pp-stat" style="--pp-stat-accent:' + t.series[field.slot - 1] + '">' +
            '<div class="pp-stat__label">' + tr(field.label) + "</div>" +
            '<div class="pp-stat__value">' + fmt(data[field.key]) + (field.suffix || "") + "</div>" +
            '<div class="pp-stat__note">' + tr("k ") + escapeHtml(String(data.posledni_datum || "—")) + "</div>" +
            "</div>"
          );
        });
        root.innerHTML = tiles.join("") ||
          '<div class="pp-error">' + tr("Souhrnná data nejsou k dispozici.") + '</div>';
        setOrigin(root.parentNode, result.origin);
      })
      .catch(function () {
        root.innerHTML = '<div class="pp-error">' + tr("Souhrnná data se nepodařilo načíst.") + '</div>';
      });
  }

  /* ---------------- Region map ---------------- */

  function mixHex(from, to, ratio) {
    function parse(hex) {
      var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
      return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [0, 0, 0];
    }
    var a = parse(from);
    var b = parse(to);
    return "rgb(" + a.map(function (channel, i) {
      return Math.round(channel + (b[i] - channel) * ratio);
    }).join(",") + ")";
  }

  function renderMap(root) {
    var svg = root.querySelector("svg");
    var tooltip = root.querySelector(".pp-tooltip");
    var card = root.parentNode;
    var current = null;   // what the regions show now: { regions, labels, unit, year }
    var wired = false;

    function paint(result) {
      var data = result.payload;
      var regions = data.regions || {};
      // What is being counted. Incidence maps carry "unit" in the JSON; without it
      // the original wording is kept so older data files behave the same.
      current = { regions: regions, labels: data.labels || {}, unit: data.unit || tr("případů"), year: data.year };
      var values = Object.keys(regions).map(function (code) { return regions[code]; })
        .filter(function (v) { return v > 0; });
      var min = Math.min.apply(null, values);
      var max = Math.max.apply(null, values);
      var t = tokens();

      Object.keys(regions).forEach(function (code) {
        var path = svg.querySelector('[data-region="' + code + '"]');
        if (!path) return;
        var value = regions[code] || 0;
        var ratio = max === min ? 0.5 : (value - min) / (max - min);
        path.style.fill = mixHex(t.seqLow, t.seqHigh, ratio);

        // The label sits inside the fill, so the text colour is chosen by its luminance;
        // otherwise dark regions would get dark text on a dark background.
        var label = svg.querySelector('[data-region-label="' + code + '"]');
        if (label) label.style.fill = ratio > 0.5 ? t.surface : t.textSecondary;
        path.setAttribute("tabindex", "0");
        path.setAttribute("role", "img");
        path.setAttribute("aria-label", (current.labels[code] || code) + ": " + fmt(value) + " " + current.unit);
        if (wired) return;

        // Listeners are attached once and read `current`, so switching the
        // measure repaints the map without stacking handlers.
        function show(event) {
          tooltip.style.display = "block";
          tooltip.textContent = (current.labels[code] || code) + ": " + fmt(current.regions[code] || 0) +
            " " + current.unit + " (" + current.year + ")";
          var rect = root.getBoundingClientRect();
          var x = event.clientX !== undefined ? event.clientX : rect.left + rect.width / 2;
          var y = event.clientY !== undefined ? event.clientY : rect.top;
          tooltip.style.left = (x - rect.left + 12) + "px";
          tooltip.style.top = (y - rect.top - 32) + "px";
        }
        path.addEventListener("mouseenter", show);
        path.addEventListener("mousemove", show);
        path.addEventListener("focus", show);
        path.addEventListener("mouseleave", function () { tooltip.style.display = "none"; });
        path.addEventListener("blur", function () { tooltip.style.display = "none"; });
      });
      wired = true;

      var legend = card.querySelector(".pp-map__legend");
      if (legend) {
        legend.querySelector("[data-pp-min]").textContent = fmt(min);
        legend.querySelector("[data-pp-max]").textContent = fmt(max);
      }
      setOrigin(card, result.origin);
    }

    function fail() {
      root.innerHTML = '<div class="pp-error"><span aria-hidden="true">⚠</span>' +
        "<span>" + tr("Data mapy se nepodařilo načíst.") + "</span></div>";
    }

    // Two measures of one map (per 100,000 / counts): the switch in the card head
    // swaps the data file, the legend unit and the note under the map.
    card.querySelectorAll("[data-pp-map-measure]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (btn.getAttribute("aria-pressed") === "true") return;
        card.querySelectorAll("[data-pp-map-measure]").forEach(function (b) {
          b.setAttribute("aria-pressed", String(b === btn));
        });
        card.querySelectorAll("[data-pp-map-unit]").forEach(function (el) {
          el.textContent = btn.getAttribute("data-unit");
        });
        var which = btn.getAttribute("data-pp-map-measure");
        card.querySelectorAll("[data-pp-map-note]").forEach(function (el) {
          el.hidden = el.getAttribute("data-pp-map-note") !== which;
        });
        loadChartData(btn.getAttribute("data-src")).then(paint).catch(fail);
      });
    });

    return loadChartData(root.dataset.src).then(paint).catch(fail);
  }

  /* ---------------- Anomaly detection signals ---------------- */

  var SIGNALS_PREVIEW = 20;   // rows visible without expanding
  var NOMINAL_ALPHA = 0.01;   // 99th percentile: the number of exceedances expected by chance

  /**
   * Table of current exceedances of the expected level. Honesty is part of the
   * design: the header always states how many exceedances would be expected at
   * the given threshold by pure chance; without that sentence the list would
   * read as a list of epidemics.
   */
  function renderSignals(root) {
    var body = root.querySelector("[data-pp-signals-body]");

    function typeBadge(s) {
      if (isUndecided(s)) return '<span class="badge text-bg-secondary">' + tr("nelze rozhodnout") + '</span>';
      if (s.type === "rare") return '<span class="badge text-bg-warning">' + tr("vzácná nemoc") + '</span>';
      if (s.type === "sporadic") return '<span class="badge text-bg-warning">' + tr("mimo dosavadní výskyt") + '</span>';
      return s.score !== null && s.score !== undefined ? fmt(s.score) + "×" : "—";
    }

    function draw(data) {
      var signals = data.signals || [];
      var expectedByChance = Math.round((data.n_series_scored || 0) * NOMINAL_ALPHA);
      var html =
        '<p class="pp-card__subtitle">' + tr("Období ") + '<strong>' + escapeHtml(String(data.target_period || "—")) +
        "</strong>" + tr(" · hodnoceno ") + fmt(data.n_series_scored) + tr(" řad (diagnóza × kraj) · ") +
        "<strong>" + fmt(signals.length) + tr(" překročení") + "</strong>" +
        (data.n_signals_undecided ? tr(", z toho ") + fmt(data.n_signals_undecided) + tr(" nelze rozhodnout kvůli novému kanálu hlášení") : "") +
        (expectedByChance ? " · ~" + fmt(expectedByChance) + tr(" z nich čekáme čistou náhodou") : "") +
        "</p>";

      if (!signals.length) {
        body.innerHTML = html +
          '<p class="pp-error" style="color:inherit">' + tr("Žádná řada aktuálně nepřekračuje očekávanou hladinu.") + '</p>';
        return;
      }

      /* The detector sorts undecidable signals last; a heading goes before the first
         of them to make clear that the rows below are not confirmed exceedances. */
      var firstUndecided = -1;
      signals.forEach(function (s, i) { if (firstUndecided < 0 && isUndecided(s)) firstUndecided = i; });

      var rows = signals.map(function (s, i) {
        var hidden = i >= SIGNALS_PREVIEW ? ' hidden data-pp-signals-extra' : "";
        var divider = i === firstUndecided
          ? "<tr" + hidden + ' class="pp-signals-divider"><th colspan="8" scope="colgroup">' +
            tr("Nárůst může být jen nový kanál hlášení — nelze rozhodnout") + "</th></tr>"
          : "";
        var viaChannel = s.reporting_channel ? fmt(s.reporting_channel.ews) : "—";
        return divider + "<tr" + hidden + (isUndecided(s) ? ' class="pp-signals-undecided"' : "") + ">" +
          '<td class="text-end">' + (i + 1) + "</td>" +
          "<td>" + escapeHtml(s.diagnoza_nazev || s.diagnoza || "?") + "</td>" +
          "<td>" + escapeHtml(s.kraj_nazev || s.kraj_kod || "?") + "</td>" +
          '<td class="text-end"><strong>' + fmt(s.observed) + "</strong></td>" +
          '<td class="text-end">' + viaChannel + "</td>" +
          '<td class="text-end">' + fmtInt(s.expected) + "</td>" +
          '<td class="text-end">' + fmtInt(s.threshold) + "</td>" +
          '<td class="text-end">' + typeBadge(s) + "</td>" +
          "</tr>";
      });

      html += '<div style="overflow-x:auto"><table class="pp-table">' +
        '<caption class="visually-hidden">' + tr("Řady nad očekávanou hladinou") + '</caption>' +
        '<thead><tr><th scope="col">#</th><th scope="col">' + tr("Diagnóza") + '</th><th scope="col">' + tr("Kraj") + '</th>' +
        '<th scope="col" class="text-end" title="' + tr("Kolik případů bylo za daný měsíc skutečně nahlášeno") + '">' + tr("Nahlášeno") + '</th>' +
        '<th scope="col" class="text-end" title="' + tr("Kolik z nahlášených případů přišlo novým kanálem hlášení (EWS), který funguje od července 2025 a v historii chybí") + '">' + tr("Z toho novým kanálem") + '</th>' +
        '<th scope="col" class="text-end" title="' + tr("Kolik případů tahle nemoc v tomhle kraji a ročním období mívá v běžném roce") + '">' + tr("Obvykle bývá") + '</th>' +
        '<th scope="col" class="text-end" title="' + tr("Do téhle hodnoty se počet ještě dá vysvětlit běžným kolísáním; nad ní začíná signál") + '">' + tr("Ještě v normě do") + '</th>' +
        '<th scope="col" class="text-end" title="' + tr("(nahlášeno − obvykle) / (mez normy − obvykle); 1 = právě na mezi normy") + '">' + tr("Skóre překročení") + '</th></tr></thead>' +
        "<tbody>" + rows.join("") + "</tbody></table></div>";

      if (signals.length > SIGNALS_PREVIEW) {
        html += '<button type="button" class="pp-btn mt-2" data-pp-signals-more aria-expanded="false">' +
          tr("Zobrazit všech ") + fmt(signals.length) + "</button>";
      }
      body.innerHTML = html;

      var more = body.querySelector("[data-pp-signals-more]");
      if (more) {
        more.addEventListener("click", function () {
          var open = more.getAttribute("aria-expanded") === "true";
          body.querySelectorAll("[data-pp-signals-extra]").forEach(function (tr) {
            tr.hidden = open;
          });
          more.setAttribute("aria-expanded", open ? "false" : "true");
          more.textContent = open
            ? tr("Zobrazit všech ") + fmt(signals.length)
            : tr("Zobrazit jen prvních ") + SIGNALS_PREVIEW;
        });
      }
    }

    return loadChartData(root.dataset.src)
      .then(function (result) {
        setOrigin(root, result.origin);
        draw(result.payload);
      })
      .catch(function (err) {
        body.innerHTML = '<div class="pp-error"><span aria-hidden="true">⚠</span><span>' +
          tr("Signály se nepodařilo načíst") + " (" + escapeHtml(err.message) + ").</span></div>";
      });
  }

  /* ---------------- New reporting channel (EWS) ----------------
   * Since 7/2025 ÚZIS also accepts cases through EWS reporting, so series jump
   * without any rise in illness. The detector (pathogensportal-db, channel_verdict)
   * states for each affected signal whether it still holds after subtracting
   * those cases. "Undecidable" = the increase may be entirely due to the new
   * channel; the portal shows it, but separately and without strength, otherwise
   * false epidemics would dominate the table and the map.
   */
  function isUndecided(sig) {
    return !!(sig && sig.reporting_channel && !sig.reporting_channel.robust);
  }

  /* ---------------- Signals from the weekly ÚZIS summary ---------------- */

  var MONTHS_CS = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen",
                   "září", "říjen", "listopad", "prosinec"];
  var MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August",
                   "September", "October", "November", "December"];

  function monthName(period) {
    var m = /^(\d{4})-(\d{2})$/.exec(period || "");
    if (!m) return period || "—";
    return (EN ? MONTHS_EN : MONTHS_CS)[parseInt(m[2], 10) - 1] + " " + m[1];
  }

  function isoDay(stamp) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(stamp || "");
    if (!m) return "—";
    var d = parseInt(m[3], 10), mo = parseInt(m[2], 10);
    return EN ? d + " " + MONTHS_EN[mo - 1].slice(0, 3) + " " + m[1] : d + ". " + mo + ". " + m[1];
  }

  /**
   * Eleven diagnoses up to the last complete month, one tile each: state badge,
   * the month's count, twelve months as bars against the usual range of the years
   * before EWS, and one sentence. Diagnoses whose series EWS changed are shown
   * but not scored — the chart says why better than a table row would.
   * Colours as in pp-isin.js: slot 1 = reported the earlier way, slot 2 = EWS.
   */
  function renderSignalsWeekly(root) {
    var body = root.querySelector("[data-pp-signals-body]");
    var ORDER = { signal: 0, nelze_rozhodnout: 1, v_norme: 2, nehodnoceno: 3, zmena_hlaseni: 4 };
    var BADGE = {
      signal:           ["pp-sigw-badge--alert", "nad obvyklou úrovní"],
      v_norme:          ["pp-sigw-badge--ok", "v normě"],
      nelze_rozhodnout: ["pp-sigw-badge--muted", "nelze rozhodnout"],
      nehodnoceno:      ["pp-sigw-badge--muted", "nehodnotí se"],
      zmena_hlaseni:    ["pp-sigw-badge--muted", "změna hlášení"]
    };

    function name(r) {
      return escapeHtml((EN && r.diagnoza_nazev_en) || r.diagnoza_nazev || r.diagnoza || "?");
    }
    function region(s) {
      return escapeHtml((EN && s.kraj_nazev_en) || s.kraj_nazev || s.kraj_kod || "?");
    }
    function shortMonth(period) {
      var m = /^(\d{4})-(\d{2})$/.exec(period || "");
      return m ? parseInt(m[2], 10) + "/" + m[1].slice(2) : "";
    }
    /* A limit of 36.5 against 37 reported must not read as "37, limit 37". */
    function limit(v) {
      if (typeof v !== "number") return "—";
      return v < 100 ? fmt(Math.round(v * 10) / 10) : fmtInt(v);
    }
    function cases(n) {
      if (EN) return n === 1 ? "case" : "cases";
      return n === 1 ? "případ" : (n >= 2 && n <= 4 && Number.isInteger(n) ? "případy" : "případů");
    }

    /* Bars: earlier way + EWS stacked; behind them a grey box per month = usual range. */
    function chart(r) {
      var months = r.months || [];
      var W = 240, H = 70, pad = 2, n = months.length || 1, slot = W / n, bw = Math.max(4, slot * 0.6);
      var max = 1;
      months.forEach(function (m) { max = Math.max(max, m.n, m.hi || 0); });
      function y(v) { return H - pad - (H - 2 * pad) * v / max; }
      var parts = months.map(function (m, i) {
        var x = i * slot + (slot - bw) / 2, out = "";
        if (m.lo !== null && m.hi !== null) {
          var top = y(m.hi), bot = y(m.lo);
          out += '<rect class="pp-sigw-range" x="' + (i * slot + 1).toFixed(1) + '" y="' + top.toFixed(1) +
            '" width="' + (slot - 2).toFixed(1) + '" height="' + Math.max(1.5, bot - top).toFixed(1) + '"></rect>';
        }
        var old = m.n - m.ews;
        out += '<rect class="pp-sigw-old" x="' + x.toFixed(1) + '" y="' + y(old).toFixed(1) + '" width="' + bw.toFixed(1) +
          '" height="' + (H - pad - y(old)).toFixed(1) + '"></rect>';
        out += '<rect class="pp-sigw-ews" x="' + x.toFixed(1) + '" y="' + y(m.n).toFixed(1) + '" width="' + bw.toFixed(1) +
          '" height="' + (y(old) - y(m.n)).toFixed(1) + '"></rect>';
        return out;
      }).join("");
      var first = months[0] ? shortMonth(months[0].period) : "", last = months.length ? shortMonth(months[months.length - 1].period) : "";
      return '<svg class="pp-sigw-chart" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="' +
        escapeHtml(name(r) + tr(": hlášené případy za posledních 12 měsíců, část z hlášení EWS zvlášť, šedě obvyklé rozpětí let před EWS")) +
        '">' + parts + "</svg>" +
        '<div class="pp-sigw-axis"><span>' + first + "</span><span>" + last + "</span></div>";
    }

    function sentence(r, regional) {
      switch (r.status) {
        case "signal":
          return tr("Víc než obvykle: mez normy je ") + limit(r.threshold) + tr(", obvykle bývá ") + limit(r.expected) + "." +
            (regional.length ? " " + tr("V krajích: ") + regional.map(function (s) {
              return region(s) + " (" + fmt(s.observed) + tr(", mez ") + limit(s.threshold) + ")";
            }).join(", ") + "." : "");
        case "v_norme":
          return tr("V běžném rozpětí: mez normy je ") + limit(r.threshold) + "." +
            (regional.length ? " " + tr("Nad mezí jen v krajích: ") + regional.map(function (s) {
              return region(s) + " (" + fmt(s.observed) + ")";
            }).join(", ") + "." : "");
        case "nelze_rozhodnout":
          return tr("Nad mezí normy, ale jen díky hlášením EWS; nelze rozhodnout, jestli jde o skutečný nárůst.");
        case "zmena_hlaseni":
          return tr("Nehodnotí se. EWS zachytil případy, které se dřív nehlásily: hlášených je ") +
            fmt(r.level_ratio) + tr("× víc než v minulých letech, převážně kvůli novému způsobu hlášení.");
        default:
          return tr("Nehodnotí se: srovnatelné historie je zatím málo") +
            (r.epidemic_months && r.epidemic_months.length ? tr(" (minulé roky zkreslila epidemie)") : "") + ".";
      }
    }

    function draw(data) {
      var national = (data.national || []).slice().sort(function (a, b) {
        return (ORDER[a.status] - ORDER[b.status]) || (b.observed - a.observed);
      });
      var regionalBy = {};
      (data.signals || []).forEach(function (s) {
        if (s.kraj_kod === "CZ" || isUndecided(s)) return;
        (regionalBy[s.diagnoza] = regionalBy[s.diagnoza] || []).push(s);
      });
      var input = data.input || {};

      var html = '<p class="pp-card__subtitle">' + tr("Měsíc ") + "<strong>" + escapeHtml(monthName(data.target_period)) +
        "</strong>" + tr(" · data ÚZIS k ") + isoDay(input.data_as_of) + "</p>" +
        '<div class="pp-sigw-legend" aria-hidden="true">' +
        '<span><i class="pp-sigw-sw pp-sigw-old"></i>' + tr("hlášeno dosavadním způsobem") + "</span>" +
        '<span><i class="pp-sigw-sw pp-sigw-ews"></i>' + tr("z hlášení EWS") + "</span>" +
        '<span><i class="pp-sigw-sw pp-sigw-range"></i>' + tr("obvyklé rozpětí (2022 – červen 2025)") + "</span></div>" +
        '<div class="pp-sigw-grid">';

      national.forEach(function (r) {
        var b = BADGE[r.status] || BADGE.nehodnoceno;
        var ews = r.ews_share !== null && r.ews_share !== undefined ? fmtInt(r.ews_share * 100) + tr(" % z EWS") : "";
        html += '<article class="pp-sigw-tile pp-sigw-tile--' + r.status + '">' +
          '<div class="pp-sigw-head"><h3 class="pp-sigw-name">' + name(r) + "</h3>" +
          '<span class="pp-sigw-badge ' + b[0] + '">' + tr(b[1]) + "</span></div>" +
          '<p class="pp-sigw-value"><strong>' + fmt(r.observed) + "</strong> " + cases(r.observed) +
          (ews ? ' <span class="pp-sigw-ewsshare">' + ews + "</span>" : "") + "</p>" +
          chart(r) +
          '<p class="pp-sigw-text">' + sentence(r, regionalBy[r.diagnoza] || []) + "</p></article>";
      });
      html += "</div>";

      /* Figures behind the tiles, for those who want them. */
      html += '<details class="mt-3"><summary>' + tr("Zobrazit čísla v tabulce") + "</summary>" +
        '<div style="overflow-x:auto"><table class="pp-table mt-2"><thead><tr>' +
        '<th scope="col">' + tr("Diagnóza") + '</th><th scope="col">' + tr("Stav") + "</th>" +
        '<th scope="col" class="text-end">' + tr("Nahlášeno") + "</th>" +
        '<th scope="col" class="text-end">' + tr("Z toho novým kanálem") + "</th>" +
        '<th scope="col" class="text-end">' + tr("Obvykle bývá") + "</th>" +
        '<th scope="col" class="text-end">' + tr("Ještě v normě do") + "</th></tr></thead><tbody>" +
        national.map(function (r) {
          return "<tr><td>" + name(r) + "</td><td>" + tr((BADGE[r.status] || BADGE.nehodnoceno)[1]) + "</td>" +
            '<td class="text-end">' + fmt(r.observed) + "</td>" +
            '<td class="text-end">' + fmt(r.ews) + "</td>" +
            '<td class="text-end">' + fmtInt(r.expected) + "</td>" +
            '<td class="text-end">' + fmtInt(r.threshold) + "</td></tr>";
        }).join("") + "</tbody></table></div></details>";

      body.innerHTML = html;
    }

    return loadChartData(root.dataset.src)
      .then(function (result) {
        setOrigin(root, result.origin);
        draw(result.payload);
      })
      .catch(function (err) {
        body.innerHTML = '<div class="pp-error"><span aria-hidden="true">⚠</span><span>' +
          tr("Signály se nepodařilo načíst") + " (" + escapeHtml(err.message) + ").</span></div>";
      });
  }

  /* ---------------- Recolouring on theme switch ---------------- */

  var themeListeners = [];

  function onThemeChange(callback) {
    themeListeners.push(callback);
  }

  new MutationObserver(function () {
    themeListeners.forEach(function (callback) { callback(); });
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-bs-theme"] });

  /* ---------------- Signals: table + map of one diagnosis ---------------- */

  /* The map shows one selected diagnosis, not the number of signals: regions are
     coloured by the strength of its signal, regions without a signal stay white.
     The table on the left is both a listing and a selector; by default the
     strongest signal is selected.

     Reads the same anomaly_signals.json as everything else around signals, so no
     new data file is needed.

     Rows with kraj_kod === "CZ" are not a sum of regions; detect_anomalies.py
     computes them separately over the national series. They are therefore left
     out of the map and shown as a separate sentence below it. */
  function renderSignalMap(root) {
    var svg     = root.querySelector("svg");
    var tbody   = root.querySelector("[data-pp-signalmap-rows]");
    var titleEl = root.querySelector("[data-pp-signalmap-title]");
    var emptyEl = root.querySelector("[data-pp-signalmap-empty]");
    var legend  = root.querySelector("[data-pp-signalmap-legend]");
    var natEl   = root.querySelector("[data-pp-signalmap-national]");
    var tooltip = root.querySelector(".pp-tooltip");
    var mapBox  = root.querySelector(".pp-map");
    if (!svg || !tbody || !mapBox) return;

    return loadChartData(root.dataset.src)
      .then(function (result) {
        var all = (result.payload || {}).signals || [];

        /* Grouped by diagnosis. The key is the ICD-10 code, not the Czech name:
           the name is free text and may be renamed. */
        var groups = {};
        all.forEach(function (sig) {
          var key = sig.diagnoza;
          if (!groups[key]) {
            groups[key] = { code: key, name: sig.diagnoza_nazev || key, regions: {}, national: null, max: 0 };
          }
          if (sig.kraj_kod === "CZ") { groups[key].national = sig; return; }
          groups[key].regions[sig.kraj_kod] = sig;
          /* Diagnosis order is determined only by decidable signals. */
          if (!isUndecided(sig) && sig.score > groups[key].max) groups[key].max = sig.score;
        });

        var order = Object.keys(groups).sort(function (a, b) {
          return groups[b].max - groups[a].max;
        });
        if (!order.length) return;

        var t = tokens();
        var regionPaths = {};
        svg.querySelectorAll("[data-region]").forEach(function (path) {
          regionPaths[path.getAttribute("data-region")] = path;
        });

        function clearMap() {
          Object.keys(regionPaths).forEach(function (code) {
            var path = regionPaths[code];
            /* White, not "the lightest shade of the scale". A region without a signal is
               not the region with the lowest value; the model makes no claim about it,
               which must not be confused with "almost nothing". */
            path.style.fill = "#ffffff";
            path.classList.remove("is-clickable");
            path.removeAttribute("tabindex");
            path.removeAttribute("aria-label");
          });
        }

        var current = null;

        function select(code, animate) {
          var g = groups[code];
          if (!g) return;
          current = g;
          /* Switching under an open tooltip would leave the previous diagnosis's
             numbers showing until the pointer leaves the region. */
          tooltip.style.display = "none";

          tbody.querySelectorAll("[data-dg]").forEach(function (row) {
            var on = row.getAttribute("data-dg") === code;
            row.classList.toggle("is-selected", on);
            row.setAttribute("aria-selected", on ? "true" : "false");
            if (on && animate) {
              /* Restart the animation: without removing the class and forcing a reflow,
                 it does not run again on a second click on the same row. */
              row.classList.remove("is-flash");
              void row.offsetWidth;
              row.classList.add("is-flash");
            }
          });
          if (animate) {
            svg.classList.remove("is-switching");
            void svg.offsetWidth;
            svg.classList.add("is-switching");
          }

          titleEl.textContent = g.name;
          clearMap();

          var codes = Object.keys(g.regions);
          /* `score` is null for "rare" signals: for rare diseases the model does not
             compute strength, and the Signals page describes them with a separate label.
             Without the filter Math.min/max would return NaN and mixHex would get a NaN
             ratio, so a diagnosis with only such signals would render without colours. */
          var scores = codes.filter(function (c) { return !isUndecided(g.regions[c]); })
            .map(function (c) { return g.regions[c].score; })
            .filter(function (v) { return typeof v === "number"; });
          var min = scores.length ? Math.min.apply(null, scores) : 0;
          var max = scores.length ? Math.max.apply(null, scores) : 0;

          if (!codes.length) {
            /* The diagnosis has only a national signal, none in any region. The map stays
               white and says why; an empty map without explanation looks like an error. */
            emptyEl.hidden = false;
            emptyEl.textContent = tr("V žádném kraji tato diagnóza signál nemá.");
            legend.hidden = true;
          } else {
            emptyEl.hidden = true;
            legend.hidden = false;
            legend.querySelector("[data-pp-min]").textContent = fmt(min);
            legend.querySelector("[data-pp-max]").textContent = fmt(max);
          }

          codes.forEach(function (rc) {
            var path = regionPaths[rc];
            if (!path) return;
            var sig = g.regions[rc];
            var sc = typeof sig.score === "number" ? sig.score : min;
            var ratio = max === min ? 1 : (sc - min) / (max - min);
            /* An undecidable signal gets no scale shade: the strength it would express may
               be entirely due to the new reporting channel. Grey, not white: the region
               has a signal, it just cannot be decided. */
            path.style.fill = isUndecided(sig) ? withAlpha(t.rest, 0.35) : mixHex(t.seqLow, t.seqHigh, ratio);
            path.classList.add("is-clickable");
            path.setAttribute("tabindex", "0");
            path.setAttribute("aria-label",
              sig.kraj_nazev + ": " + tr("nahlášeno") + " " + fmt(sig.observed) +
              ", " + tr("obvykle bývá") + " " + fmtInt(sig.expected) +
              ", " + tr("ještě v normě do") + " " + fmtInt(sig.threshold) +
              (isUndecided(sig) ? ", " + tr("nelze rozhodnout — nový kanál hlášení") : ""));

          });

          if (g.national) {
            natEl.hidden = false;
            natEl.innerHTML = "<strong>" + tr("Celostátně") + ":</strong> " +
              tr("nahlášeno") + " " + fmt(g.national.observed) + ", " +
              tr("obvykle bývá") + " " + fmtInt(g.national.expected) + ", " +
              tr("ještě v normě do") + " " + fmtInt(g.national.threshold) +
              " — " + tr("skóre překročení") + " " + fmt(g.national.score);
          } else {
            natEl.hidden = true;
          }
        }

        /* Tooltip listeners are attached once per region, not on every selection.
           Attaching them in select() would leave stale listeners after clearMap(),
           so a region without a signal would show the previous diagnosis's numbers
           and gain an extra listener on every switch.

           The handler reads `current` only when it fires, so it always matches the
           current selection. A region without a signal shows nothing. */
        Object.keys(regionPaths).forEach(function (rc) {
          var path = regionPaths[rc];

          function show(event) {
            var sig = current && current.regions[rc];
            if (!sig) { tooltip.style.display = "none"; return; }
            tooltip.style.display = "block";
            tooltip.innerHTML =
              "<strong>" + escapeHtml(sig.kraj_nazev) + "</strong><br>" +
              tr("nahlášeno") + ": " + fmt(sig.observed) + "<br>" +
              tr("obvykle bývá") + ": " + fmtInt(sig.expected) + "<br>" +
              tr("ještě v normě do") + ": " + fmtInt(sig.threshold) + "<br>" +
              (sig.reporting_channel ? tr("z toho novým kanálem") + ": " + fmt(sig.reporting_channel.ews) + "<br>" : "") +
              (isUndecided(sig) ? "<em>" + tr("nelze rozhodnout — nový kanál hlášení") + "</em>"
                                : tr("skóre překročení") + " " + fmt(sig.score));
            var rect = mapBox.getBoundingClientRect();
            var x = event.clientX !== undefined ? event.clientX : rect.left + rect.width / 2;
            var y = event.clientY !== undefined ? event.clientY : rect.top;
            var left = x - rect.left + 14;
            if (left + 170 > rect.width) left = Math.max(4, x - rect.left - 180);
            tooltip.style.left = left + "px";
            tooltip.style.top = Math.max(4, y - rect.top - 78) + "px";
          }
          function hide() { tooltip.style.display = "none"; }

          path.addEventListener("mouseenter", show);
          path.addEventListener("mousemove", show);
          path.addEventListener("focus", show);
          path.addEventListener("mouseleave", hide);
          path.addEventListener("blur", hide);
        });

        /* These are <button> elements, so tabindex, role and Enter/Space handling are
           not needed; the browser provides them. */
        tbody.querySelectorAll("[data-dg]").forEach(function (btn) {
          btn.addEventListener("click", function () { select(btn.getAttribute("data-dg"), true); });
        });

        select(order[0]);
      })
      .catch(function () {
        var host = root.querySelector("[data-pp-signalmap-title]");
        if (host) host.textContent = tr("Data signálů se nepodařilo načíst.");
      });
  }

  /* ---------------- Start ---------------- */

  /* Full-window loading overlay (partials/page-loader.html). It disappears once
     all loads on the page have finished, including failed ones: each renderer has
     its own .catch that renders the error into its card, so its promise always
     settles. An error in one card therefore cannot block the overlay.

     The overlay is shown in CSS only after a delay so it does not flash on a fast
     load. If it is not visible yet it is removed at once; if it is, it fades out. */
  function hidePageLoader() {
    document.querySelectorAll("[data-pp-page-loader]").forEach(function (el) {
      var opacity = parseFloat(getComputedStyle(el).opacity) || 0;
      if (opacity < 0.05) { el.remove(); return; }
      el.style.animation = "none";
      el.style.opacity = String(opacity);
      void el.offsetWidth;
      el.style.transition = "opacity .2s ease-out";
      el.style.opacity = "0";
      setTimeout(function () { el.remove(); }, 220);
    });
    document.querySelectorAll("[data-pp-busy]").forEach(function (el) {
      el.removeAttribute("aria-busy");
    });
  }

  /* ---------------- Views: switch between whole sections of a page ---------------- */

  /**
   * One button per [data-pp-view]; the chosen view is shown, the others hidden.
   * The URL hash names the view, so a link can open it and the back button is not
   * polluted (replaceState). Runs before the renderers: a chart created inside a
   * hidden view is sized by Chart.js's ResizeObserver once the view is shown.
   */
  function initViews() {
    var bar = document.querySelector("[data-pp-views]");
    var views = Array.prototype.slice.call(document.querySelectorAll("[data-pp-view]"));
    if (!bar || views.length < 2) return;
    var box = bar.querySelector("[data-pp-views-options]");
    box.innerHTML = views.map(function (v) {
      return '<button type="button" class="pp-period__item" data-pp-view-id="' + escapeHtml(v.id) + '" aria-controls="' +
        escapeHtml(v.id) + '">' + escapeHtml(v.getAttribute("data-pp-view-title") || v.id) + "</button>";
    }).join("");
    function show(id, push) {
      views.forEach(function (v) { v.hidden = v.id !== id; });
      box.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-pp-view-id") === id));
      });
      if (push && window.history && history.replaceState) history.replaceState(null, "", "#" + id);
      // Maps and charts that measure their box need a nudge after leaving display:none.
      window.dispatchEvent(new Event("resize"));
    }
    var fromHash = (location.hash || "").slice(1);
    show(views.some(function (v) { return v.id === fromHash; }) ? fromHash : views[0].id, false);
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-pp-view-id]");
      if (b) show(b.getAttribute("data-pp-view-id"), true);
    });
    bar.hidden = false;
  }

  function init() {
    initViews();
    var pending = [];
    function run(selector, render) {
      document.querySelectorAll(selector).forEach(function (el) { pending.push(render(el)); });
    }
    if (window.Chart) {
      Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
      Chart.defaults.font.size = 12;
      Chart.defaults.color = tokens().textSecondary;
      initPeriodSwitch();
      run("[data-pp-chart]", renderChart);
    }
    run("[data-pp-comment]", renderComment);
    run("[data-pp-stats]", renderStats);
    run("[data-pp-map]", renderMap);
    run("[data-pp-signals]", renderSignals);
    run("[data-pp-signals-weekly]", renderSignalsWeekly);
    run("[data-pp-signalmap]", renderSignalMap);

    // Equivalent of Promise.allSettled without depending on it: the rejection is
    // swallowed here because the renderer has already reported it in its card.
    Promise.all(pending.map(function (p) {
      return Promise.resolve(p).catch(function () {});
    })).then(hidePageLoader);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);

/* Progressive controls for the small European panels. The build embeds the
 * same released JSON used by the static tables. No client-side API calls. */
(function () {
  'use strict';

  const en = document.documentElement.lang.startsWith('en');
  const t = (english, czech) => en ? english : czech;
  const locale = t('en-GB', 'cs-CZ');
  const number = new Intl.NumberFormat(locale);
  const decimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const percent = n => decimal.format(n) + t('%', ' %');
  // Match the static counts in europe/ratio.html, including Czech z/ze.
  function ratio(count, total) {
    const whole = number.format(total);
    if (en) return number.format(count) + ' / ' + whole;
    const first = whole.match(/^[0-9]+/)[0];
    const ze = /^([23467]|1[23467]|[23467][0-9]|[123467][0-9]{2})$/.test(first);
    return number.format(count) + (ze ? ' ze ' : ' z ') + whole;
  }
  const sum = row => row.reduce((a, b) => a + b, 0);
  const option = select => select.options[select.selectedIndex].text;
  const element = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };

  function csvField(value) {
    if (value == null) return '';
    if (typeof value === 'number') return String(value);
    // Keep external strings inert in spreadsheet applications.
    const safe = String(value).replace(/^(\s*[=+@-])/, "'$1");
    return '"' + safe.replace(/"/g, '""') + '"';
  }

  function download(panel, data, rows) {
    const button = panel.querySelector('[data-eu-csv]');
    button.addEventListener('click', () => {
      const [header, ...records] = rows();
      const sources = data.meta.sources;
      const credits = [
        sources.map(s => s.citation || s.publisher).join(' | '),
        sources.map(s => s.licence.url).join(' | '),
        sources.map(s => s.landing_page).join(' | '),
        data.meta.release || '', panel.querySelector('[data-eu-check]')?.dateTime || '',
        'Pathogen Portal CZ. ' + data.calculation
      ];
      const lines = [
        [...header, 'credit', 'terms', 'source', 'source_release', 'last_checked', 'processing'],
        ...records.map(row => [...row, ...credits])
      ];
      const csv = lines.map(row => row.map(csvField).join(',')).join('\r\n') + '\r\n';
      const link = element('a');
      link.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
      link.download = data.meta.chart_id + '.csv';
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    });
    button.hidden = false;
  }

  function season(panel, d) {
    const period = panel.querySelector('[data-eu-year]');
    const plot = panel.querySelector('[data-eu-plot]');
    const bars = plot.querySelector('.eu-bars');
    const rows = [...panel.querySelectorAll('.eu-values tbody tr')];
    const series = ['cz', 'chfl'].map(key => {
      const box = panel.querySelector('[data-eu-share="' + key + '"]');
      return { key, box, name: box.querySelector('.eu-label').textContent.trim() };
    });
    const months = rows.map(row => row.cells[0].textContent);
    const missing = panel.querySelector('[data-eu-missing]');
    let chosen;

    function select(i) {
      chosen = i;
      [...bars.children].forEach((btn, j) => btn.setAttribute('aria-pressed', String(i === j)));
      plot.querySelector('.eu-readout').textContent = bars.children[i].dataset.readout;
    }

    function draw() {
      const selected = period.value;
      const allYears = panel.querySelector('[data-eu-all]');
      if (allYears) allYears.hidden = selected !== 'all';
      panel.querySelector('[data-eu-period]').textContent = option(period);
      if (missing) {
        const dates = d.no_report.filter(m => selected === 'all' || m.slice(0, 4) === selected);
        missing.parentElement.hidden = dates.length === 0;
        missing.textContent = dates.map(m => months[Number(m.slice(5)) - 1] + ' ' + m.slice(0, 4)).join(', ');
      }
      for (const s of series) {
        const values = d[s.key].filter((_, j) => selected === 'all' || d.years[j] === Number(selected));
        s.counts = rows.map((_, i) => sum(values.map(y => y[i])));
        s.total = sum(s.counts);
        s.shares = s.counts.map(n => 100 * n / s.total);
        const autumn = sum(s.counts.slice(8, 11));
        s.box.querySelector('b').textContent = percent(100 * autumn / s.total);
        s.box.querySelector('[data-eu-count]').textContent = ratio(autumn, s.total);
      }
      const top = Math.ceil(Math.max(...series.flatMap(s => s.shares)) / 5) * 5;
      bars.replaceChildren();
      rows.forEach((row, i) => {
        const button = element('button');
        button.type = 'button';
        if (8 <= i && i <= 10) button.className = 'eu-autumn';
        const columns = element('span', null, 'eu-pair');
        const texts = [months[i]];
        series.forEach((s, j) => {
          const label = number.format(s.counts[i]) + ' (' + percent(s.shares[i]) + ')';
          row.cells[j + 1].textContent = label;
          texts.push(s.name + ' ' + label);
          const bar = element('i', null, 'eu-' + s.key);
          bar.style.height = (100 * s.shares[i] / top) + '%';
          columns.append(bar);
        });
        button.dataset.readout = texts.join(' · ');
        button.setAttribute('aria-label', button.dataset.readout);
        button.append(columns, element('span', months[i], 'eu-month'));
        button.addEventListener('click', () => select(i));
        button.addEventListener('focus', () => select(i));
        button.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') select(i); });
        button.addEventListener('keydown', e => {
          const target = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: 11 }[e.key];
          if (target != null) {
            e.preventDefault();
            bars.children[(target + 12) % 12].focus();
          }
        });
        bars.append(button);
      });
      // One shared scale, always starting at zero.
      bars.dataset.scale = top + t('%', ' %');
      select(chosen ?? series[0].counts.indexOf(Math.max(...series[0].counts)));
    }
    period.addEventListener('change', draw);
    draw();
    plot.hidden = false;
    panel.querySelector('.eu-values').open = false;
    download(panel, d, () => [
      ['icd10_cz', 'period', 'reporting_system', 'month', 'cases', 'total_cases', 'share_percent', 'cz_months_without_row'],
      ...series.flatMap(s => s.counts.map((n, i) => {
        const missing = s.key === 'cz' ? d.no_report.filter(m =>
          (period.value === 'all' || m.slice(0, 4) === period.value) && Number(m.slice(5)) === i + 1) : [];
        return [d.code, option(period), s.key.toUpperCase(), i + 1, n, s.total,
          Number(s.shares[i].toFixed(4)), missing.join(' ')];
      }))
    ]);
  }

  function matrix(panel, render) {
    const table = panel.querySelector('.eu-matrix');
    const scroll = table.parentNode;
    const date = panel.querySelector('[data-eu-date]');
    const virus = panel.querySelector('[data-eu-virus]');
    function update() {
      const i = Number(date.value);
      render(i, option(date), virus);
      for (const row of table.rows) {
        for (const cell of row.cells) cell.classList.toggle('eu-chosen', cell.cellIndex === i + 1);
      }
      revealColumn();
    }
    function revealColumn() {
      const row = table.rows[0];
      const cell = row.cells[Number(date.value) + 1];
      const margin = row.cells[0].offsetWidth;
      const x = cell.offsetLeft - scroll.scrollLeft;
      if (x < margin || x + cell.offsetWidth > scroll.clientWidth) {
        scroll.scrollLeft = cell.offsetLeft - (scroll.clientWidth + margin - cell.offsetWidth) / 2;
      }
    }
    // A web font or a viewport change can move the selected column off screen.
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(revealColumn);
      observer.observe(table);
      observer.observe(scroll);
    }
    date.addEventListener('change', update);
    if (virus) virus.addEventListener('change', update);
    table.addEventListener('click', e => {
      const cell = e.target.closest('td, th');
      if (cell && cell.cellIndex > 0) {
        date.value = String(cell.cellIndex - 1);
        update();
      }
    });
    update();
  }

  function flu(panel, d) {
    const totals = panel.querySelector('.eu-totals');
    const rows = [...panel.querySelectorAll('tr[data-country]')];
    matrix(panel, (i, label) => {
      totals.replaceChildren(element('span', label, 'visually-hidden'));
      for (const row of rows) {
        const cell = d.values[row.dataset.country][i];
        const country = row.cells[0].textContent;
        const item = element('div');
        const valid = cell !== 'conflict' && cell[0] != null;
        const result = valid ? percent(cell[0]) : cell === 'conflict' ? '!' : '·';
        const count = row.cells[i + 1].title;
        item.append(element('span', country), element('b', result), element('span', count));
        totals.append(item);
      }
    });
    totals.hidden = false;
    download(panel, d, () => [
      ['iso_week', 'country', 'positivity_percent', 'detections', 'tests', 'status'],
      ...rows.flatMap(row => {
        const code = row.dataset.country;
        return d.values[code].map((cell, i) => [d.weeks[i], code,
          ...(cell === 'conflict' ? [null, null, null, 'conflict'] :
            [...cell, cell[0] == null ? 'incomplete' : 'reported'])]);
      })
    ]);
  }

  function sweden(panel, d) {
    const totals = panel.querySelector('.eu-water-summary');
    const dates = panel.querySelector('[data-eu-date]').options;
    const labels = {};
    for (const span of panel.querySelectorAll('[data-label]')) labels[span.dataset.label] = span.textContent;
    const rows = [...panel.querySelectorAll('.eu-se tbody tr')];
    let current;
    matrix(panel, (i, label, virus) => {
      if (current !== virus.value) {
        current = virus.value;
        panel.querySelector('[data-eu-target]').textContent = option(virus);
        rows.forEach((row, r) => [...d.results[current][r]].forEach((value, j) => {
          const cell = row.cells[j + 1];
          cell.dataset.result = value;
          cell.textContent = value;
          cell.setAttribute('aria-label', labels[value]);
          cell.title = d.sites[r] + ' · ' + dates[j].text + ' · ' + labels[value];
        }));
      }
      const count = key => d.results[current].filter(row => row[i] === key).length;
      const valid = count('+') + count('-');
      const detail = [
        label, option(virus), t('Sites without a record', 'Místa bez záznamu') + ' ' + count('.'),
        t('Invalid samples', 'Neplatné vzorky') + ' ' + count('x')
      ];
      totals.replaceChildren(
        element('span', valid ? t('Positive samples', 'Pozitivní vzorky') : t('No valid samples', 'Žádné platné vzorky')),
        element('b', valid ? ratio(count('+'), valid) : '—'),
        element('span', detail.join(' · ')));
    });
    totals.hidden = false;
    const statuses = { '+': 'detected', '-': 'negative', '.': 'no_record', x: 'invalid' };
    download(panel, d, () => [
      ['site', 'sampling_date', 'target', 'result'],
      ...d.sites.flatMap((site, r) => d.dates.map((day, i) =>
        [site, day, current, statuses[d.results[current][r][i]]]))
    ]);
  }

  function papers(panel, d) {
    const w = d.window;
    const linked = new Set(w.linked.ids);
    download(panel, d, () => [
      ['selection', 'pmid', 'europe_pmc_data_link', 'title', 'journal', 'published', 'pubmed'],
      ...w.papers.ids.map(id => [w.start + '-' + w.end, id, linked.has(id) ? 'yes' : 'no',
        '', '', '', 'https://pubmed.ncbi.nlm.nih.gov/' + id + '/']),
      ...d.articles.map(a => ['recent_titles', a.pmid, '', a.title, a.journal, a.date,
        'https://pubmed.ncbi.nlm.nih.gov/' + a.pmid + '/'])
    ]);
  }

  for (const section of document.querySelectorAll('[data-eu]')) {
    const panels = [...section.querySelectorAll('[data-eu-panel]')];
    for (const panel of panels) {
      try {
        const d = JSON.parse(panel.querySelector('[data-eu-json]').textContent);
        const kind = panel.dataset.euPanel;
        const checked = panel.querySelector('[data-eu-check]')?.dateTime;
        const days = value => (Date.now() - Date.parse(value)) / 86400000;
        const late = ['sweden', 'flu'].includes(kind) && days(d.meta.period.end_date) >= 22;
        panel.querySelector('[data-eu-stale]').hidden = Boolean(checked) && days(checked) < 15 && !late;
        ({ season, flu, sweden, papers })[kind](panel, d);
        for (const control of panel.querySelectorAll('.eu-control')) control.hidden = false;
      } catch (error) {
        // Keep the build-time table, links and other panels available.
        console.warn('European panel controls unavailable', error);
      }
    }
    const disease = section.querySelector('[data-eu-disease]');
    if (disease) {
      function switchPanel() {
        for (const panel of panels) panel.hidden = panel.dataset.code !== disease.value;
      }
      disease.addEventListener('change', switchPanel);
      disease.parentNode.hidden = false;
      switchPanel();
    }
  }

  // The earlier domestic charts expand after the browser follows a fragment.
  // Keep the requested panel in view until the visitor starts interacting.
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('.pp-eu') && target.closest('.pp-dash-body') && window.ResizeObserver) {
    const intent = new AbortController();
    const observer = new ResizeObserver(() => {
      if (!intent.signal.aborted && location.hash === '#' + target.id) {
        target.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
    function stop() {
      observer.disconnect();
      intent.abort();
    }
    for (const event of ['pointerdown', 'wheel', 'touchstart', 'keydown', 'hashchange']) {
      window.addEventListener(event, stop, { passive: true, signal: intent.signal });
    }
    observer.observe(target.closest('.pp-dash-body'));
    setTimeout(stop, 5000);
  }
}());

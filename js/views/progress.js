import { listAnalyses, expandPoints } from '../lib/store.js';
import { analyze, fmt } from '../lib/metrics.js';
import { figure, focusBox } from '../lib/draw.js';
import { esc, fmtDate } from '../lib/ui.js';

export function render(el) {
  const list = listAnalyses().map((r) => {
    const points = expandPoints(r.points);
    return { ...r, points, res: analyze(points, r.intake?.sex) };
  });

  if (!list.length) {
    el.innerHTML = `<div class="wrap page">
      <div class="page-head"><div><h1>Your scans</h1></div></div>
      <div class="plate empty">
        <h2>No scans yet</h2>
        <p>Your reports are saved here, in this browser only. Scan again every month in the same light and distance to see how your measurements change.</p>
        <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center"><a class="btn" href="#/start">Start your first analysis</a><a class="btn ghost" href="#/sample">See a sample report</a></div>
      </div></div>`;
    return;
  }

  const sel = new Set(list.length >= 2 ? [list[1].id, list[0].id] : []);

  const thumb = (r) => {
    const box = focusBox(r.points, [10, 152, 234, 454], r.size, 0.12, 4 / 3);
    return figure({ points: r.points, size: r.size, image: r.image, viewBox: box, tracing: !r.image, label: 'Scan thumbnail' });
  };

  function compare() {
    if (sel.size !== 2) return '<p class="muted">Select two scans to compare them.</p>';
    const [a, b] = list.filter((r) => sel.has(r.id)).sort((x, y) => x.createdAt - y.createdAt);
    const bm = Object.fromEntries(b.res.metrics.map((m) => [m.id, m]));
    return `<div class="table-scroll"><table>
      <thead><tr><th>Measurement</th><th class="n">${fmtDate(a.createdAt)}</th><th class="n">${fmtDate(b.createdAt)}</th><th class="n">Change</th><th>Typical</th></tr></thead>
      <tbody>${a.res.metrics.map((m) => {
        const n = bm[m.id];
        const delta = n.value - m.value;
        const centre = (m.range[0] + m.range[1]) / 2;
        const toward = Math.abs(n.value - centre) < Math.abs(m.value - centre);
        const tiny = Math.abs(delta) < Math.pow(10, -m.digits) / 2;
        return `<tr><td>${esc(m.name)}</td><td class="n">${fmt(m)}</td><td class="n">${fmt(n)}</td>
          <td class="n delta ${tiny ? '' : toward ? 'toward' : 'away'}">${tiny ? 'No change' : `${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(m.digits)}${m.unit}`}</td>
          <td class="muted small">${m.range[0].toFixed(m.digits)}–${m.range[1].toFixed(m.digits)}${m.unit}</td></tr>`;
      }).join('')}</tbody></table></div>
      <p class="small muted" style="margin-top:14px">Blue changes moved toward the middle of the typical range. Small changes often come from photo conditions rather than real change.</p>`;
  }

  el.innerHTML = `<div class="wrap page">
    <div class="page-head">
      <div><h1>Your scans</h1><p class="lede">${list.length} ${list.length === 1 ? 'scan' : 'scans'} saved in this browser.</p></div>
      <a class="btn" href="#/start">New scan</a>
    </div>
    <div class="history">${list.map((r) => `
      <article class="hcard ${sel.has(r.id) ? 'sel' : ''}" data-id="${r.id}">
        <a class="thumb ${r.image ? '' : 'plate'}" href="#/report/${r.id}" aria-label="Open report from ${fmtDate(r.createdAt)}">${thumb(r)}</a>
        <div class="info"><b>${fmtDate(r.createdAt)}</b><span>${r.res.summary.within} of ${r.res.summary.total} in typical range</span></div>
        <div class="row">
          <a class="btn ghost sm" href="#/report/${r.id}">Report</a>
          <a class="btn ghost sm" href="#/plan/${r.id}">Plan</a>
          ${list.length > 1 ? `<label class="pick"><input type="checkbox" ${sel.has(r.id) ? 'checked' : ''}> Compare</label>` : ''}
        </div>
      </article>`).join('')}
    </div>
    ${list.length > 1 ? `<section class="compare"><h2 style="font-size:var(--step-3);margin-bottom:20px">Compare scans</h2><div id="cmp">${compare()}</div></section>` : ''}
  </div>`;

  el.querySelectorAll('.hcard .pick input').forEach((cb) => cb.addEventListener('change', () => {
    const card = cb.closest('.hcard'), cid = card.dataset.id;
    if (cb.checked) {
      if (sel.size >= 2) {
        const first = [...sel][0]; sel.delete(first);
        const other = el.querySelector(`.hcard[data-id="${first}"]`);
        other.classList.remove('sel'); other.querySelector('.pick input').checked = false;
      }
      sel.add(cid);
    } else sel.delete(cid);
    card.classList.toggle('sel', cb.checked);
    el.querySelector('#cmp').innerHTML = compare();
  }));
}

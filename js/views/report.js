import { getAnalysis, expandPoints, deleteAnalysis } from '../lib/store.js';
import { session } from '../lib/session.js';
import { analyze, REGIONS, fmt, fmtRange } from '../lib/metrics.js';
import { figure, focusBox } from '../lib/draw.js';
import { getTessellation, CONTOURS } from '../lib/landmarks.js';
import { esc, fmtDate, faceShape, shapeIcon, icons, toast } from '../lib/ui.js';

const STATUS = { within: 'Within range', near: 'Near range', outside: 'Outside range' };
const KIND = {
  structural: 'Structural. Set mostly by bone structure; styling changes how it reads.',
  soft: 'Responsive. Grooming and styling change it directly.',
  mixed: 'Partly structural. Habits, body composition or care can shift it.',
};

export function loadRecord(id) {
  let rec = getAnalysis(id);
  if (!rec && session.lastRecord?.id === id) rec = session.lastRecord;
  if (!rec) return null;
  const points = expandPoints(rec.points);
  const res = analyze(points, rec.intake?.sex);
  return { ...rec, points, res };
}

export function gauge(m) {
  const [lo, hi] = m.range, w = hi - lo;
  const a = lo - w * 0.9, b = hi + w * 0.9;
  const p = (v) => Math.max(2, Math.min(98, ((v - a) / (b - a)) * 100));
  return `<div class="gauge ${m.status}" aria-label="${esc(m.name)}: ${fmt(m)}, typical ${fmtRange(m)}">
    <div class="track"></div>
    <div class="band" style="left:${p(lo)}%;width:${p(hi) - p(lo)}%"></div>
    <span class="lbl" style="left:${p(lo)}%">${lo.toFixed(m.digits)}</span>
    <span class="lbl" style="left:${p(hi)}%">${hi.toFixed(m.digits)}</span>
    <div class="pin" style="left:${p(m.value)}%"></div>
  </div>`;
}

export function metricCard(m, rec) {
  const box = focusBox(rec.points, m.focus, rec.size, 0.22, 0.78);
  const fig = figure({
    points: rec.points, size: rec.size, image: rec.image, viewBox: box, marks: m.marks,
    tracing: !rec.image, className: rec.image ? 'on-photo' : '', label: `${m.name} drawn on the face`,
  });
  return `<article class="metric" id="m-${m.id}">
    <div class="crop ${rec.image ? '' : 'plate'}">${fig}</div>
    <div class="body">
      <div class="row1"><h3>${esc(m.name)}</h3><span class="val num">${fmt(m)}</span></div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span class="tag ${m.status}">${STATUS[m.status]}</span><span class="small muted num">Typical ${fmtRange(m)}</span></div>
      ${gauge(m)}
      <p class="read">${esc(m[m.direction])}</p>
      <p>${esc(m.what)}</p>
      <p class="foot-note">${KIND[m.kind]}${m.estimated ? ' Hairline position is estimated.' : ''}</p>
    </div>
  </article>`;
}

export function render(el, { id }) {
  const rec = loadRecord(id);
  if (!rec) {
    el.innerHTML = `<div class="wrap page"><div class="plate empty"><h2>This report isn’t here</h2><p>It may have been deleted, or it was saved in a different browser. Reports live only in the browser where they were made.</p><a class="btn" href="#/progress">See your scans</a></div></div>`;
    return;
  }
  const { res } = rec;
  const M = Object.fromEntries(res.metrics.map((m) => [m.id, m]));
  const shape = faceShape(res.metrics);
  const who = rec.demo ? 'Sample report' : rec.intake?.name ? `Prepared for ${esc(rec.intake.name)}` : 'Your report';
  const base = rec.demo ? '#/sample' : `#/report/${rec.id}`;
  const planHref = `#/plan/${rec.id}`;
  const tess = getTessellation();

  const layerDefs = [
    { id: 'tracing', label: 'Tracing' },
    ...(rec.image && tess ? [{ id: 'mesh', label: 'Landmark mesh' }] : []),
    { id: 'proportions', label: 'Proportions' },
    { id: 'eyes', label: 'Eyes and nose' },
    { id: 'lower', label: 'Mouth and jaw' },
    { id: 'symmetry', label: 'Symmetry' },
  ];
  const layers = new Set(['tracing', 'proportions']);
  const marksFor = {
    proportions: [...M.lowerThird.marks, M.fwhr.marks[0]],
    eyes: [...M.ipd.marks.slice(0, 1), ...M.intercanthal.marks.slice(0, 1), ...M.noseWidth.marks.slice(0, 1), ...M.canthal.marks.slice(0, 2)],
    lower: [...M.mouthIpd.marks.slice(0, 1), ...M.jaw.marks, ...M.chinPhiltrum.marks],
  };

  const viewer = () => {
    const marks = ['proportions', 'eyes', 'lower'].filter((k) => layers.has(k)).flatMap((k) => marksFor[k]);
    return figure({
      viewBox: focusBox(rec.points, CONTOURS.oval, rec.size, 0.16, 0.84),
      points: rec.points, size: rec.size, image: rec.image, tracing: layers.has('tracing'), mesh: layers.has('mesh'), tess,
      marks, symmetry: layers.has('symmetry') ? res.symmetryDetail : null, className: rec.image ? 'on-photo' : '', label: 'Your face with measurements',
    });
  };

  const counts = { within: 0, near: 0, outside: 0 };
  res.metrics.forEach((m) => counts[m.status]++);

  el.innerHTML = `
  <div class="wrap page">
    <header class="report-head">
      <div>
        <div class="meta"><span>${who}</span><span>${fmtDate(rec.createdAt)}</span>${rec.intake?.sex ? `<span>Ranges for ${rec.intake.sex === 'male' ? 'men' : 'women'}${rec.intake.age ? `, ${esc(rec.intake.age.replace('-', '–'))}` : ''}</span>` : ''}</div>
        <h1>${res.summary.within} of ${res.summary.total} proportions sit in the typical range</h1>
      </div>
      <div class="actions">
        <a class="btn" href="${planHref}">View your plan</a>
        <button class="btn ghost" id="print">${icons.print}<span>Save as PDF</span></button>
        ${rec.demo ? '' : '<button class="btn ghost" id="del">Delete</button>'}
      </div>
    </header>

    <section class="overview">
      <div class="viewer">
        <div class="stage ${rec.image ? '' : 'plate'}" id="viewer">${viewer()}</div>
        <div class="layers" role="group" aria-label="Overlay layers">
          ${layerDefs.map((l) => `<button type="button" data-layer="${l.id}" aria-pressed="${layers.has(l.id)}">${l.label}</button>`).join('')}
        </div>
      </div>
      <div>
        <div class="tally">
          <div class="big num">${res.summary.within}<small>/${res.summary.total}</small></div>
          <p>Measurements inside the typical range for your group. ${counts.near ? `${counts.near} more ${counts.near === 1 ? 'is' : 'are'} just outside it.` : ''} Ranges describe what is common, not what is ideal.</p>
          <div class="dist" aria-hidden="true">${res.metrics.slice().sort((a, b) => ['within', 'near', 'outside'].indexOf(a.status) - ['within', 'near', 'outside'].indexOf(b.status)).map((m) => `<span class="${m.status}" title="${esc(m.name)}"></span>`).join('')}</div>
          <div class="legend"><span><i></i>Within ${counts.within}</span><span><i class="near"></i>Near ${counts.near}</span><span><i class="outside"></i>Outside ${counts.outside}</span></div>
        </div>
        <div class="duo">
          <div>
            <h3>Closest to typical</h3>
            <ul>${res.summary.strengths.map((m) => `<li><a href="${base}::m-${m.id}"><span>${esc(m.name)}</span><span class="num">${fmt(m)}</span></a></li>`).join('')}</ul>
          </div>
          <div>
            <h3>Most room to work with</h3>
            <ul>${res.summary.potential.length ? res.summary.potential.map((m) => `<li><a href="${base}::m-${m.id}"><span>${esc(m.name)}</span><span class="num">${fmt(m)}</span></a></li>`).join('') : '<li class="muted small" style="padding-top:9px">Everything is within range.</li>'}</ul>
          </div>
        </div>
        <div class="face-shape">${shapeIcon(shape.name)}<div><b>${shape.name} face shape</b><p>${shape.text}</p></div></div>
      </div>
    </section>

    <div class="regionbar"><nav aria-label="Report sections">${REGIONS.map((r, i) => `<a href="#" data-target="r-${r.id}" class="${i === 0 ? 'on' : ''}">${r.name}</a>`).join('')}</nav></div>

    ${REGIONS.map((r) => {
      const list = res.metrics.filter((m) => m.region === r.id);
      return `<section class="region" id="r-${r.id}">
        <div class="region-head"><h2>${r.name}</h2><p>${r.blurb}</p></div>
        <div class="metrics">${list.map((m) => metricCard(m, rec)).join('')}</div>
      </section>`;
    }).join('')}

    <div class="disclaimer"><b>About these measurements.</b> They come from automated landmark detection on one photo. Camera distance, lens, angle, lighting and expression all shift them, so treat small differences with caution and compare scans taken the same way. Facet is not a medical service.</div>
    <div class="no-print" style="margin-top:32px;display:flex;gap:12px;flex-wrap:wrap"><a class="btn" href="${planHref}">View your plan</a>${rec.demo ? '<a class="btn ghost" href="#/start">Start your own analysis</a>' : '<a class="btn ghost" href="#/progress">All scans</a>'}</div>
  </div>`;

  el.querySelectorAll('[data-layer]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.layer;
    if (layers.has(k)) layers.delete(k); else layers.add(k);
    b.setAttribute('aria-pressed', layers.has(k));
    el.querySelector('#viewer').innerHTML = viewer();
  }));
  el.querySelector('#print').addEventListener('click', () => window.print());
  const del = el.querySelector('#del');
  if (del) del.addEventListener('click', () => {
    if (del.dataset.armed) { deleteAnalysis(rec.id); toast('Scan deleted'); location.hash = '#/progress'; return; }
    del.dataset.armed = '1'; del.textContent = 'Click again to delete'; del.style.borderColor = 'var(--flag)'; del.style.color = 'var(--flag)';
    setTimeout(() => { if (del.isConnected) { delete del.dataset.armed; del.textContent = 'Delete'; del.style.cssText = ''; } }, 4000);
  });

  const links = [...el.querySelectorAll('.regionbar a')];
  links.forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); document.getElementById(a.dataset.target).scrollIntoView({ behavior: 'smooth' }); }));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) links.forEach((a) => a.classList.toggle('on', a.dataset.target === en.target.id));
    });
  }, { rootMargin: '-140px 0px -60% 0px' });
  el.querySelectorAll('.region').forEach((s) => io.observe(s));
  return () => io.disconnect();
}

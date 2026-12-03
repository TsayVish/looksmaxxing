import { demoPoints, DEMO_SIZE } from '../lib/demo.js';
import { analyze, REGIONS, fmt } from '../lib/metrics.js';
import { figure } from '../lib/draw.js';
import { IDX } from '../lib/landmarks.js';
import { icons } from '../lib/ui.js';
import { metricCard } from './report.js';

const COMPARES = {
  lowerThird: 'nose base to chin', upperThird: 'hairline to brow', fwhr: 'cheekbones to lip–lid height', faceRatio: 'length to width',
  eyeFifth: 'one fifth of face width', midface: 'pupils to upper lip', ipd: 'share of face width', intercanthal: 'one eye width',
  canthal: 'degrees', eyeAspect: 'height to width', brow: 'peak above pupil', noseWidth: 'inner eye gap', mouthNose: 'nose width',
  mouthIpd: 'pupil distance', lipRatio: 'lower to upper', chinPhiltrum: 'chin to philtrum', jaw: 'cheekbone width', symmetry: '36 mirrored pairs',
};

export function render(el) {
  const pts = demoPoints();
  const res = analyze(pts, 'female');
  const byId = Object.fromEntries(res.metrics.map((m) => [m.id, m]));
  const vb = [70, 50, 860, 929];
  const pick = ['lowerThird', 'canthal', 'jaw', 'noseWidth'];
  const marks = [
    ...byId.lowerThird.marks, ...byId.upperThird.marks.slice(0, 1),
    ...byId.ipd.marks.slice(0, 1), ...byId.jaw.marks.slice(0, 2), ...byId.noseWidth.marks.slice(0, 1),
  ];
  const pos = (p) => ({ x: ((p[0] - vb[0]) / vb[2]) * 100, y: ((p[1] - vb[1]) / vb[3]) * 100 });
  const call = (p, dx, dy, value, label, delay, align = 'left') => {
    const q = pos(p);
    const side = align === 'right' ? `right:${(100 - q.x + dx).toFixed(1)}%` : `left:${(q.x + dx).toFixed(1)}%`;
    return `<div class="callout" style="${side};top:${(q.y + dy).toFixed(1)}%;animation-delay:${delay}s"><b class="num">${value}</b><span>${label}</span></div>`;
  };
  const u = res.metrics.find((m) => m.id === 'upperThird').value;
  const l = byId.lowerThird.value;

  el.innerHTML = `
  <section class="hero">
    <div class="wrap">
      <div>
        <h1>Your face, measured with care.</h1>
        <p class="lede">Facet maps 478 points on your face from a single photo and turns them into 18 clear proportions, each with a typical range and a plain-language reading. Then it builds a non-surgical plan around what you want to change.</p>
        <div class="cta">
          <a class="btn" href="#/start">Start your analysis</a>
          <a class="btn ghost" href="#/sample">See a sample report</a>
        </div>
        <p class="assure">${icons.lock}<span>Runs in your browser. Your photo is never uploaded.</span></p>
      </div>
      <div class="plate hero-plate" aria-label="A face tracing with proportion measurements">
        ${figure({ points: pts, size: DEMO_SIZE, viewBox: vb, tracing: true, marks, label: 'Sample face tracing' })}
        ${call(pts[IDX.forehead], 9, -7, `${u.toFixed(2)} : 1 : ${l.toFixed(2)}`, 'Facial thirds', 2.3)}
        ${call(pts[IDX.lEyeOut], 3, -3, `+${byId.canthal.value.toFixed(1)}°`, 'Canthal tilt', 2.55)}
        ${call(pts[IDX.lAlar], 9, -1.5, fmt(byId.noseWidth), 'Nose width to eye gap', 2.8)}
        ${call(pts[IDX.lGon], 2, 3, fmt(byId.jaw), 'Jaw to cheekbone width', 3.05)}
      </div>
    </div>
  </section>

  <section class="section" id="how">
    <div class="wrap">
      <div class="section-head">
        <h2>From photo to plan in about a minute</h2>
        <p>No account, no waiting for a reviewer. The model runs on your device, so results appear as soon as the photo is checked.</p>
      </div>
      <ol class="steps">
        <li><div class="n">1</div><h3>Tell us about you</h3><p>Age range, sex and what you would like to work on. Ranges and recommendations adjust to your answers.</p></li>
        <li><div class="n">2</div><h3>Take one front photo</h3><p>Live checks for lighting, head tilt, distance and expression help you get a photo that measures accurately.</p></li>
        <li><div class="n">3</div><h3>Read your report</h3><p>Every measurement is drawn on your photo, compared with a typical range and explained in plain language.</p></li>
        <li><div class="n">4</div><h3>Follow your plan</h3><p>A three-phase plan of grooming, skin and lifestyle changes, ranked by what your results and goals point to.</p></li>
      </ol>
    </div>
  </section>

  <section class="section" id="measure">
    <div class="wrap">
      <div class="section-head">
        <h2>What Facet measures</h2>
        <p>Each measurement is a ratio between distances on your own face, so it doesn’t depend on photo size. Ranges reflect what is common, not an ideal to match.</p>
      </div>
      <div class="catalog">
        ${REGIONS.map((r) => `
          <div class="grp">
            <h3>${r.name}</h3>
            <ul>${res.metrics.filter((m) => m.region === r.id).map((m) => `<li><span>${m.name}</span><span>${COMPARES[m.id] || ''}</span></li>`).join('')}</ul>
          </div>`).join('')}
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap sample-strip">
      <div class="stack">
        ${pick.slice(0, 2).map((id) => metricCard(byId[id], { points: pts, size: DEMO_SIZE, image: null })).join('')}
      </div>
      <div>
        <h2>Readings you can act on</h2>
        <p class="lede" style="margin-top:20px">Every card shows where you sit against the typical range, what the measurement means and whether it is structural or something styling and habits can shift. The plan links each step back to the measurements behind it.</p>
        <div class="cta" style="margin-top:28px;display:flex;gap:12px;flex-wrap:wrap">
          <a class="btn ghost" href="#/sample">Open the full sample report</a>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="privacy">
    <div class="wrap">
      <div class="section-head">
        <h2>Private by design</h2>
        <p>Facial photos are sensitive. Facet is built so they never need to leave your hands.</p>
      </div>
      <div class="privacy">
        <div>${icons.device}<h3>Analysis on your device</h3><p>The landmark model downloads to your browser and runs there. No server ever receives your photo or measurements.</p></div>
        <div>${icons.lock}<h3>Saved only in this browser</h3><p>Reports are stored locally so you can track progress. Nothing is tied to an account or an email address.</p></div>
        <div>${icons.erase}<h3>Delete anytime</h3><p>Remove any scan from Your scans and it is gone. Clearing your browser data removes everything.</p></div>
      </div>
    </div>
  </section>

  <section class="section" id="faq">
    <div class="wrap">
      <div class="section-head"><h2>Questions</h2><p></p></div>
      <div class="faq">
        <details><summary>How accurate are the measurements?</summary><p>Landmark detection is accurate to a few pixels on a sharp, well-lit front photo. The bigger source of error is the photo itself: phone cameras held close distort proportions, and head tilt or a smile changes several ratios. Facet checks for these before measuring. For the most reliable trend, re-scan in the same place, light and distance.</p></details>
        <details><summary>Is this a beauty score?</summary><p>No. Facet does not rate attractiveness. It reports proportions against ranges common in the population and explains what each one means. Being outside a range is not a flaw; many striking faces sit outside several.</p></details>
        <details><summary>Why does it ask for my sex and age?</summary><p>Six measurements, such as brow height and jaw width, have different typical ranges by sex, and some recommendations only make sense for some people. Age range helps choose sensible skin steps. Ancestry is optional.</p></details>
        <details><summary>Can it measure my profile?</summary><p>Not yet. This version measures from a front photo. Profile measurements such as chin projection and jaw angle need a side photo and are planned for a future version.</p></details>
        <details><summary>Does the plan include surgery or injectables?</summary><p>No. Every step is non-surgical: skin care, grooming, hair, posture, sleep and body composition. If you want to explore procedures, the plan points you to an in-person consultation with a board-certified professional.</p></details>
      </div>
    </div>
  </section>

  <section class="wrap closing">
    <div class="plate">
      <h2>Take your first scan. It stays on this device.</h2>
      <a class="btn" href="#/start">Start your analysis</a>
    </div>
  </section>`;

  el.querySelectorAll('.hero-plate .marks > *').forEach((n, i) => n.style.setProperty('--i', Math.floor(i / 3)));
}

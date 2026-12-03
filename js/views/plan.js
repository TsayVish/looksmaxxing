import { loadRecord } from './report.js';
import { buildPlan } from '../lib/plan.js';
import { GOALS } from '../lib/methods.js';
import { esc, dots, EVIDENCE, EFFORT, icons, fmtDate } from '../lib/ui.js';

const goalLabel = Object.fromEntries(GOALS.map((g) => [g.id, g.label]));
const STATUS = { near: 'just outside range', outside: 'outside range' };

export function render(el, { id }) {
  const rec = loadRecord(id);
  if (!rec) { location.replace('#/progress'); return; }
  const plan = buildPlan(rec.res.metrics, rec.intake || {});
  const reportHref = rec.demo ? '#/sample' : `#/report/${rec.id}`;
  const goals = (rec.intake?.goals || []).map((g) => goalLabel[g]).filter(Boolean);
  const potential = rec.res.summary.potential;

  const item = (it, open) => {
    const metricR = it.reasons.filter((r) => r.type === 'metric');
    const goalR = it.reasons.filter((r) => r.type === 'goal');
    return `<details class="item" ${open ? 'open' : ''}>
      <summary>
        <h3>${esc(it.title)}</h3>
        <div class="facts">
          <span><b>${dots(it.effort)}</b>${EFFORT[it.effort]}</span>
          <span><b>${esc(it.costText)}</b>Cost</span>
        </div>
        <p class="sum">${esc(it.summary)}</p>
        ${metricR.length || goalR.length || it.stretch ? `<div class="because">
          ${metricR.map((r) => `<span>${esc(r.name)} ${STATUS[r.status]}</span>`).join('')}
          ${goalR.slice(0, 2).map((r) => `<span class="g">Your goal: ${esc(goalLabel[r.id].toLowerCase())}</span>`).join('')}
          ${it.stretch ? '<span class="g">A stretch for your effort or budget</span>' : ''}
        </div>` : ''}
      </summary>
      <div class="detail">
        <ol>${it.how.map((h) => `<li>${esc(h)}</li>`).join('')}</ol>
        <div class="ev"><b>${EVIDENCE[it.evidence]}</b>${esc(it.why)}</div>
      </div>
    </details>`;
  };

  el.innerHTML = `
  <div class="wrap page">
    <div class="plan-intro">
      <div>
        <p class="muted small" style="margin-bottom:12px">${rec.demo ? 'Sample plan' : rec.intake?.name ? `For ${esc(rec.intake.name)}` : 'Your plan'}, from the scan on ${fmtDate(rec.createdAt)}</p>
        <h1 style="font-size:var(--step-4)">A six-month plan in three phases</h1>
        <p class="lede" style="margin-top:18px">${plan.totals.count} steps, chosen from your goals and the measurements with the most room to work with. Every step is non-surgical. Open any step to see how to do it and the evidence behind it.</p>
      </div>
      <div>
        ${goals.length ? `<p class="small muted" style="margin-bottom:8px">Your goals</p><div class="focus-list">${goals.map((g) => `<span>${esc(g)}</span>`).join('')}</div>` : ''}
        ${potential.length ? `<p class="small muted" style="margin:18px 0 8px">Measurements in focus</p><div class="focus-list">${potential.map((m) => `<span>${esc(m.name)}</span>`).join('')}</div>` : ''}
        <div style="display:flex;gap:10px;margin-top:24px;flex-wrap:wrap" class="no-print">
          <a class="btn ghost sm" href="${reportHref}">Back to report</a>
          <button class="btn ghost sm" id="print">${icons.print}<span>Save as PDF</span></button>
        </div>
      </div>
    </div>

    ${plan.phases.map((ph) => `
      <section class="phase">
        <div class="ph-head">
          <div class="ph-n">${ph.n}</div>
          <div class="ph-name">${ph.name}</div>
          <div class="ph-span">${ph.span}</div>
          <p class="ph-blurb">${ph.blurb}</p>
        </div>
        <div class="items">${ph.items.length ? ph.items.map((it, i) => item(it, ph.n === 1 && i === 0)).join('') : '<p class="muted">Nothing extra is needed in this phase. Keep up the earlier steps.</p>'}</div>
      </section>`).join('')}

    <div class="disclaimer"><b>Before you start.</b> These are general, low-risk suggestions, not medical advice. Check with a doctor or pharmacist before starting new treatments, especially if you are pregnant, take medication or have a skin condition. If you notice that tracking your appearance is making you anxious, take a break from it.</div>
  </div>`;
  el.querySelector('#print')?.addEventListener('click', () => window.print());
}

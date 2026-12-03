// Builds a phased plan from measurements and the intake answers.
import { METHODS } from './methods.js';

export const PHASES = [
  { n: 1, name: 'Foundations', span: 'Weeks 1–4', blurb: 'Fast, low-cost changes that set up everything else.' },
  { n: 2, name: 'Build', span: 'Months 1–3', blurb: 'Habits and treatments that need consistency to show.' },
  { n: 3, name: 'Refine', span: 'Months 3–6', blurb: 'Review, re-measure and decide what is worth going further on.' },
];

const EFFORT_CAP = { low: 1, medium: 2, high: 3 };
const BUDGET_CAP = { minimal: 1, moderate: 2, flexible: 3 };

export function buildPlan(metrics, intake) {
  const byId = Object.fromEntries(metrics.map((x) => [x.id, x]));
  const goals = new Set(intake.goals || []);
  const effortCap = EFFORT_CAP[intake.effort] || 2;
  const budgetCap = BUDGET_CAP[intake.budget] || 2;

  const scored = METHODS
    .filter((mt) => !mt.sex || mt.sex === intake.sex)
    .map((mt) => {
      let score = mt.base || 0;
      const reasons = [];
      const hits = (mt.goals || []).filter((g) => goals.has(g));
      if (hits.length) score += 3 + (hits.length - 1);
      hits.forEach((g) => reasons.push({ type: 'goal', id: g }));
      for (const [id, dir] of mt.metrics || []) {
        const x = byId[id];
        if (!x || x.status === 'within') continue;
        if (dir && dir !== x.direction) continue;
        score += x.status === 'outside' ? 5 : 3.5;
        reasons.push({ type: 'metric', id, name: x.name, status: x.status });
      }
      const over = Math.max(0, mt.effort - effortCap) + Math.max(0, mt.cost - budgetCap);
      score -= over * 4;
      return { ...mt, score, reasons, stretch: over > 0 };
    })
    .filter((mt) => mt.score > 1.5);

  const phases = PHASES.map((ph) => ({
    ...ph,
    items: pick(scored.filter((mt) => mt.phase === ph.n).sort((a, b) => b.score - a.score), ph.n === 3 ? 3 : 6),
  }));

  const all = phases.flatMap((p) => p.items);
  const totals = {
    count: all.length,
    monthlyLow: all.filter((x) => x.cost <= 1).length,
  };
  return { phases, totals };
}

// Top items with at most two per category, so a plan never becomes all skincare.
function pick(list, n) {
  const seen = {};
  const out = [];
  for (const it of list) {
    if (out.length >= n) break;
    seen[it.category] = (seen[it.category] || 0) + 1;
    if (seen[it.category] <= 2) out.push(it);
  }
  return out;
}

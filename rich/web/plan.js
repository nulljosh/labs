// The same maths as ios/App/Plan.swift. test.mjs checks both against the same figures.
export const target = p => p.spending * 12 * 25;

export function forecast(p, limit = 1200) {
  let { savings, debt } = p;
  const grow = (1 + p.growth / 100) ** (1 / 12), interest = 1 + p.debtRate / 1200, goal = target(p);
  const worth = [savings - debt];
  if (goal <= 0) return { months: null, worth };
  while (savings - debt < goal) {
    if (worth.length > limit) return { months: null, worth };
    savings *= grow;
    debt *= interest;
    const spare = p.income - p.spending, paid = Math.min(Math.max(spare, 0), debt);
    debt -= paid;
    savings += spare - paid;
    worth.push(savings - debt);
    if (savings < 0) return { months: null, worth };
  }
  return { months: worth.length - 1, worth };
}

export function apply(p, move) {
  if (move.kind === 'spend') return { ...p, spending: Math.max(0, p.spending - move.amount) };
  if (move.kind === 'earn') return { ...p, income: p.income + move.amount };
  const paid = Math.min(p.savings, p.debt);
  return { ...p, savings: p.savings - paid, debt: p.debt - paid };
}

export const moves = p => [
  { id: 'debt', title: 'Pay debt with savings', kind: 'debt' },
  { id: 'raise', title: 'Get a 5% raise', kind: 'earn', amount: Math.round(p.income * 0.05) },
  { id: 'roommate', title: 'Get a roommate', kind: 'spend', amount: 600 },
  { id: 'car', title: 'Sell a car', kind: 'spend', amount: 500 },
  { id: 'side', title: 'Take a small side job', kind: 'earn', amount: 300 },
  { id: 'cook', title: 'Eat out once less a week', kind: 'spend', amount: 120 },
  { id: 'subs', title: 'Cancel subscriptions', kind: 'spend', amount: 40 },
].filter(m => m.kind === 'debt' ? p.debt > 0 && p.savings > 0 : m.kind === 'earn' ? m.amount > 0 : m.amount <= p.spending * 0.4);

export function span(months) {
  const y = Math.floor(months / 12), m = months % 12, n = (v, w) => v ? `${v} ${w}${v === 1 ? '' : 's'}` : '';
  return [n(y, 'year'), n(m, 'month')].filter(Boolean).join(', ') || 'no time';
}

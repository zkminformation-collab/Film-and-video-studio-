const status = document.getElementById('plan-status');
const container = document.getElementById('plans');
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

function text(tag, value, className) {
  const element = document.createElement(tag);
  element.textContent = value;
  if (className) element.className = className;
  return element;
}

async function loadPlans() {
  try {
    const response = await fetch('/api/payments/state', { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Pricing unavailable');
    const { plans } = await response.json();
    if (!Array.isArray(plans) || !plans.length) throw new Error('No plans available');
    for (const plan of plans) {
      if (typeof plan.name !== 'string' || !Number.isFinite(plan.monthlyPriceInr)) continue;
      const card = document.createElement('article');
      card.className = 'card';
      card.append(text('h3', plan.name), text('p', inr.format(plan.monthlyPriceInr) + ' / month', 'price'));
      if (Number.isFinite(plan.yearlyPriceInr) && plan.yearlyPriceInr > 0) {
        card.append(text('p', inr.format(plan.yearlyPriceInr) + ' / year'));
      }
      if (Number.isFinite(plan.monthlyCredits)) card.append(text('p', plan.monthlyCredits.toLocaleString('en-IN') + ' monthly credits'));
      if (Array.isArray(plan.features)) {
        const list = document.createElement('ul');
        for (const item of plan.features) if (typeof item === 'string') list.append(text('li', item));
        if (list.childElementCount) card.append(list);
      }
      container.append(card);
    }
    if (!container.childElementCount) throw new Error('No plans available');
    status.textContent = '';
  } catch {
    status.textContent = 'Current pricing could not be loaded. Open Credits & Plans to check availability.';
  }
}
void loadPlans();

// server/currency-service.ts
import { db } from './db';

/**
 * Simple PG helpers: adjust to your db layer if needed.
 */
async function selectRate(base: string, target: string) {
  const res = await db.execute(
    `SELECT rate, last_updated FROM currency_rates WHERE base = $1 AND target = $2`,
    [base, target]
  ) as unknown as { rows: { rate: number; last_updated: string }[] };
  return res.rows[0] || null;
}

async function upsertRate(base: string, target: string, rate: number) {
  await db.execute(
    `INSERT INTO currency_rates(base, target, rate, last_updated)
     VALUES($1,$2,$3,NOW())
     ON CONFLICT (base, target)
     DO UPDATE SET rate = EXCLUDED.rate, last_updated = NOW()`,
    [base, target, rate]
  );
}

const DEFAULT_BASE = process.env.DEFAULT_BASE_CURRENCY || 'USD';
const TTL_HOURS = Number(process.env.FX_TTL_HOURS || 24);
/**
 * Bulk update all rates for a base currency (daily cron).
 * Defaults to USD as base; configure via DEFAULT_BASE_CURRENCY env.
 */
export async function updateAllRates(base = DEFAULT_BASE): Promise<number> {
  const url = `https://api.exchangerate.host/latest?base=${encodeURIComponent(base)}`;
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`FX API error: ${resp.status}`);
  const json = await resp.json();
  const rates = json?.rates || {};
  const entries = Object.entries(rates);
  for (const [target, rate] of entries) {
    await upsertRate(base, String(target).toUpperCase(), Number(rate));
  }
  return entries.length;
}
/*4) Incorrect pricing & currencies

Likely causes
	•	Mixing quoted fares in different currencies without normalising.
	•	Client formatting not tied to the user’s locale/currency.
	•	Stale FX rates.

Fix
	•	Normalise on the server to a canonical currency (e.g., GBP) using a daily FX job; store both source currency and converted.
	•	Format on the client with Intl.NumberFormat. */
export type Money = { amount: number; currency: string };

export function convert(m: Money, fx: Record<string, number>, target = 'GBP'): Money {
  if (m.currency === target) return m;
  // fx like { 'USD': 1.29, 'EUR': 1.18 } meaning 1 target = rate * source
  const rateToGBP = (m.currency === 'GBP') ? 1 : (1 / fx[m.currency]);
  const amountGBP = m.amount * rateToGBP;
  return { amount: Math.round(amountGBP * 100) / 100, currency: 'GBP' };
}

/**
 * Convert money from one currency to another using live rates
 */
export async function convertMoney(money: Money, targetCurrency: string): Promise<Money> {
  if (money.currency === targetCurrency) return money;
  
  const rate = await getRate(money.currency, targetCurrency);
  if (!rate) {
    throw new Error(`No exchange rate available for ${money.currency} to ${targetCurrency}`);
  }
  
  const convertedAmount = money.amount * rate;
  return {
    amount: Math.round(convertedAmount * 100) / 100,
    currency: targetCurrency
  };
}

/**
 * Get a specific exchange rate base->target using cache-aside:
 *  1) read from DB if fresh
 *  2) fallback to on-demand refresh and read again
 */
export async function getRate(base: string, target: string): Promise<number | null> {
  base = base.toUpperCase();
  target = target.toUpperCase();
  if (base === target) return 1;

  const found = await selectRate(base, target);
  if (found) {
    const ageHours = (Date.now() - new Date(found.last_updated).getTime()) / 36e5;
    if (ageHours < TTL_HOURS) return Number(found.rate);
  }

  // On-demand refresh: fetch latest for this base
  try {
    await updateAllRates(base);
  } catch (e) {
    console.error('FX on-demand update failed', e);
    // as a fallback, try querying exchangerate.host for just this symbol
    try {
      const oneUrl = `https://api.exchangerate.host/latest?base=${encodeURIComponent(base)}&symbols=${encodeURIComponent(target)}`;
      const r = await fetch(oneUrl);
      if (r.ok) {
        const j = await r.json();
        const rate = j?.rates?.[target];
        if (rate) await upsertRate(base, target, Number(rate));
      }
    } catch (e2) {
      console.error('FX single-symbol fallback failed', e2);
    }
  }

  const fresh = await selectRate(base, target);
  return fresh ? Number(fresh.rate) : null;
}

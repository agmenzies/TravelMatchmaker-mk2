export const formatMoney = (amount: number, currency: string, locale = 'en-GB') =>
  new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
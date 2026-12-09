const months = 'JANUARY FEBRUARY MARCH APRIL MAY JUNE JULY AUGUST SEPTEMBER OCTOBER NOVEMBER DECEMBER'.split(' ');
const expiryLabel = /^(?:EXP(?:IRY|IRATION|IRES)?(?: DATE| ON| DT)?|USE (?:BY|BEFORE))$/;

export function readPrintedExpiry(label: string, printed: string): string {
  if (!expiryLabel.test(label.toUpperCase().replace(/[.:]/g, '').trim().replace(/\s+/g, ' '))) return '';

  const value = printed.toUpperCase().trim();
  const iso = /^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?$/.exec(value);
  if (iso) return calendarDate(iso[1], Number(iso[2]), iso[3]);

  const numeric = /^(\d{1,2})[-/. ](?:(\d{1,2})[-/. ])?(\d{4}|\d{2})$/.exec(value);
  if (numeric) {
    const [, first, second, year] = numeric;
    if (!second) return calendarDate(year, Number(first));
    if (Number(first) > 12) return calendarDate(year, Number(second), first);
    if (Number(second) > 12 || Number(first) === Number(second)) return calendarDate(year, Number(first), second);
    return '';
  }

  const named = /^(?:(\d{1,2})[\s./-]+)?([A-Z]{3,9})[\s./-]*(\d{4}|\d{2})$/.exec(value);
  if (!named) return '';
  const [, day, name, year] = named;
  const month = months.findIndex((candidate) => name === candidate || name === candidate.slice(0, 3)) + 1;
  return calendarDate(year, month, day);
}

function calendarDate(year: string, month: number, day?: string): string {
  // shortcut: printed two-digit years use the 2000s until older stock needs support.
  const fullYear = year.length === 2 ? 2000 + Number(year) : Number(year);
  if (month < 1 || month > 12 || fullYear < 1000) return '';
  const lastDay = new Date(Date.UTC(fullYear, month, 0)).getUTCDate();
  const dayOfMonth = day === undefined ? lastDay : Number(day);
  if (dayOfMonth < 1 || dayOfMonth > lastDay) return '';
  return new Date(Date.UTC(fullYear, month - 1, dayOfMonth)).toISOString().slice(0, 10);
}

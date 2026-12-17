const zone = 'Asia/Ho_Chi_Minh';
const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
});

export function vietnamDate(date = new Date()): string {
  const parts = dateFormatter.formatToParts(date);
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)?.value).join('-');
}

function shiftDay(value: string, amount: number): string {
  const [year, month, day] = value.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year!, month! - 1, day! + amount));
  return `${utcDate.getUTCFullYear()}-${String(utcDate.getUTCMonth() + 1).padStart(2, '0')}-${String(utcDate.getUTCDate()).padStart(2, '0')}`;
}

function startOfWeek(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  const weekday = new Date(Date.UTC(year!, month! - 1, day!)).getUTCDay();
  return shiftDay(value, -((weekday + 6) % 7));
}

export function dateRange(preset: string, now = new Date()): { from: string; to: string } | undefined {
  const today = vietnamDate(now);
  const yesterday = shiftDay(today, -1);
  const week = startOfWeek(today);
  const lastWeek = shiftDay(week, -7);
  const [year, month] = today.split('-').map(Number);
  const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
  const previousMonth = new Date(Date.UTC(year!, month! - 2, 1));
  const prevMonthStart = `${previousMonth.getUTCFullYear()}-${String(previousMonth.getUTCMonth() + 1).padStart(2, '0')}-01`;
  const prevMonthEnd = shiftDay(monthStart, -1);
  const quarterMonth = Math.floor((month! - 1) / 3) * 3 + 1;
  const quarterStart = `${year}-${String(quarterMonth).padStart(2, '0')}-01`;
  const prevQuarterEnd = shiftDay(quarterStart, -1);
  const prevQuarterDate = new Date(Date.UTC(year!, quarterMonth - 4, 1));
  const prevQuarterStart = `${prevQuarterDate.getUTCFullYear()}-${String(prevQuarterDate.getUTCMonth() + 1).padStart(2, '0')}-01`;
  const currentYear = `${year}-01-01`;
  const lastYear = `${year! - 1}-01-01`;
  const lastYearEnd = `${year! - 1}-12-31`;
  const ranges: Record<string, { from: string; to: string }> = {
    today: { from: today, to: today }, yesterday: { from: yesterday, to: yesterday },
    thisWeek: { from: week, to: today }, lastWeek: { from: lastWeek, to: shiftDay(week, -1) },
    thisMonth: { from: monthStart, to: today }, lastMonth: { from: prevMonthStart, to: prevMonthEnd },
    thisQuarter: { from: quarterStart, to: today }, lastQuarter: { from: prevQuarterStart, to: prevQuarterEnd },
    thisYear: { from: currentYear, to: today }, lastYear: { from: lastYear, to: lastYearEnd },
    last7Days: { from: shiftDay(today, -6), to: today }, last30Days: { from: shiftDay(today, -29), to: today },
  };
  return ranges[preset];
}

export function isValidDateRange(from: string, to: string): boolean {
  const valid = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/u.test(value) || value.startsWith('0000-')) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };
  return (!from || valid(from)) && (!to || valid(to)) && (!from || !to || from <= to);
}

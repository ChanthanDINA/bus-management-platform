/** Bus times are local to Cambodia, so they are always shown in Phnom Penh time. */
const TZ = 'Asia/Phnom_Penh';
const time = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const day = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' });
const longDay = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const isoDay = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

export const t = {
  time: (iso: string) => time.format(new Date(iso)),
  day: (iso: string) => day.format(new Date(iso)),
  longDay: (iso: string) => longDay.format(new Date(iso)),
  /** YYYY-MM-DD for a date in Phnom Penh. */
  isoDate: (d: Date = new Date()) => isoDay.format(d),
  addDays: (isoDate: string, n: number) => {
    const d = new Date(`${isoDate}T12:00:00+07:00`);
    d.setUTCDate(d.getUTCDate() + n);
    return isoDay.format(d);
  },
  dayLabel: (isoDate: string) => day.format(new Date(`${isoDate}T12:00:00+07:00`)),
  duration: (minutes: number) => {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
  },
  minutesBetween: (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000),
};

export const money = (amount: string | number, currency = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: currency === 'KHR' ? 0 : 2 }).format(Number(amount));

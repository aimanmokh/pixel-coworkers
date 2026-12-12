/** `?hour=21.5` previews the office at that time of day (0 to just under 24), like `?weather=`. */
export function forcedHour(search: string): number | null {
  const raw = new URLSearchParams(search).get('hour');
  if (raw === null || !/^\d{1,2}(\.\d+)?$/.test(raw)) return null;
  const h = Number(raw);
  return h >= 0 && h < 24 ? h : null;
}

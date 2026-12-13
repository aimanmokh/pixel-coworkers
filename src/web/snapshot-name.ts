const pad = (n: number): string => String(n).padStart(2, '0');

/** The snapshot's file name, stamped with the local date and time (YYYYMMDDhhmm). */
export function snapshotName(at: Date): string {
  const stamp = `${at.getFullYear()}${pad(at.getMonth() + 1)}${pad(at.getDate())}${pad(at.getHours())}${pad(at.getMinutes())}`;
  return `pixel-coworkers-${stamp}.png`;
}

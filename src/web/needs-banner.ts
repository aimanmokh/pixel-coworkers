/**
 * A top-centre banner while anyone waits on you (F06): who, and a click (or N) jumps to them in turn.
 * The names are first names only, so it is safe in stream-safe mode.
 */

export function needsBannerText(names: readonly string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return `${names[0]} needs you`;
  return `${names[0]} + ${names.length - 1} more need you`;
}

/** Add the banner to `host`; returns the function that shows who waits now (hidden when nobody does). */
export function createNeedsBanner(host: HTMLElement, onClick: () => void): (names: readonly string[]) => void {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'needs-banner';
  button.hidden = true;
  button.title = 'Jump to whoever needs you (N)';
  const label = document.createElement('span');
  const key = document.createElement('kbd');
  key.textContent = 'N';
  button.append(label, key);
  button.addEventListener('click', onClick);
  host.append(button);
  return (names) => {
    const text = needsBannerText(names);
    if (label.textContent !== text) label.textContent = text;
    button.hidden = text === '';
  };
}

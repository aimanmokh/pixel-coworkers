import { coverOf, setStageCover } from '../stage-cover';

/**
 * Where the welcome sits: at the bottom of the office stage (not the whole window, so it is centred
 * over the office and the side panel stays clear), or of the whole window when the stage is too
 * small to hold it. It tells the camera which part of the stage it hides, so the Auto camera frames
 * the office in the rest and a previewed template is always in view.
 */

const MIN_W = 560;
const MIN_H = 460;

export function frameOverStage(frame: HTMLElement, panel: HTMLElement): () => void {
  const wrap = document.querySelector<HTMLElement>('.stage-wrap');
  const stage = document.getElementById('stage');
  const cover = (): void => setStageCover(stage && panel.isConnected ? coverOf(stage.getBoundingClientRect(), panel.getBoundingClientRect()) : null);
  const place = (): void => {
    const r = wrap?.getBoundingClientRect();
    const roomy = r !== undefined && r.width >= MIN_W && r.height >= MIN_H;
    Object.assign(frame.style, roomy
      ? { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` }
      : { left: '0', top: '0', width: '100%', height: '100%' });
    requestAnimationFrame(cover);
  };
  const watch = new ResizeObserver(place);
  watch.observe(panel);
  if (wrap) watch.observe(wrap);
  window.addEventListener('resize', place);
  place();
  return () => {
    watch.disconnect();
    window.removeEventListener('resize', place);
    setStageCover(null);
  };
}

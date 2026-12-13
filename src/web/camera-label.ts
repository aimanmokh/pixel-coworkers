/** The camera badge's words, in one "Mode · detail · key" format for every mode (PPL-15). */
export function cameraLabel(mode: 'auto' | 'manual', tracking: boolean, name: string): string {
  if (mode === 'manual') return 'Manual · 1 for auto';
  if (tracking) return ['Follow', name, 'Esc'].filter(Boolean).join(' · ');
  return 'Auto · drag to look';
}

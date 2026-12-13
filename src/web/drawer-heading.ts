/** Who a drawer is about: the person's first name, then their role and project (role only in stream-safe mode). */
export interface HeadingSource {
  firstName(): string;
  readonly role: string;
  readonly project: string;
}

export interface DrawerHeading {
  readonly title: string;
  readonly sub: string;
}

export function drawerHeading(ch: HeadingSource, safe: boolean): DrawerHeading {
  const parts = safe ? [ch.role] : [ch.role, ch.project];
  const sub = parts.filter(Boolean).join(' · ') || (safe ? 'agent' : '');
  return { title: ch.firstName(), sub };
}

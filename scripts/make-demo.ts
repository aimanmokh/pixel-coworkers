import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Writes fixtures/demo.jsonl: two invented sessions in Claude Code's transcript
 * shape, used by `npm run demo` and for recording GIFs. No real data.
 */

type Line = Record<string, unknown>;
interface Timed {
  readonly at: number;
  readonly line: Line;
}

const BASE = Date.parse('2026-12-11T10:00:00.000Z');
let toolSeq = 0;

function session(sid: string, cwd: string, offset: number) {
  const out: Timed[] = [];
  const push = (at: number, line: Line): void =>
    void out.push({ at: at + offset, line: { sessionId: sid, cwd, timestamp: new Date(BASE + (at + offset) * 1000).toISOString(), ...line } });
  /** Each reply carries usage, so the office shows each agent's context filling up. */
  let used = 40_000 + offset * 25_000;
  const assist = (at: number, message: Line): void =>
    push(at, { type: 'assistant', message: { ...message, usage: { input_tokens: 6, cache_read_input_tokens: (used += 2_600) } } });
  return {
    out,
    prompt: (at: number, text: string) => push(at, { type: 'user', origin: { kind: 'human' }, message: { role: 'user', content: text } }),
    think: (at: number) => assist(at, { content: [{ type: 'thinking', thinking: '' }] }),
    say: (at: number, text: string, end = false) => assist(at, { content: [{ type: 'text', text }], stop_reason: end ? 'end_turn' : null }),
    tool: (at: number, name: string, input: Line, doneAt: number, result: string, isError = false) => {
      const id = `toolu_demo_${++toolSeq}`;
      assist(at, { content: [{ type: 'tool_use', id, name, input }], stop_reason: 'tool_use' });
      push(doneAt, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: result, is_error: isError }] } });
    },
    compact: (at: number) => {
      used = 120_000;
      push(at, { type: 'system', subtype: 'compact_boundary' });
    },
    todos: (at: number, items: ReadonlyArray<readonly [string, string]>) => {
      const id = `toolu_demo_${++toolSeq}`;
      const todos = items.map(([content, status]) => ({ content, status, activeForm: content }));
      assist(at, { content: [{ type: 'tool_use', id, name: 'TodoWrite', input: { todos } }] });
      push(at + 0.2, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } });
    },
    raw: push,
  };
}

/** A subagent transcript line: same session, flagged as a sidechain of `agentId`. */
function sub(parent: ReturnType<typeof session>, agentId: string, label: string, role: string) {
  let first = true;
  const line = (at: number, l: Line): void => {
    const hint = first ? { demoLabel: label, demoRole: role } : {};
    first = false;
    parent.raw(at, { isSidechain: true, agentId, ...hint, ...l });
  };
  return {
    brief: (at: number, text: string) => line(at, { type: 'user', message: { role: 'user', content: text } }),
    think: (at: number) => line(at, { type: 'assistant', message: { content: [{ type: 'thinking', thinking: '' }] } }),
    tool: (at: number, name: string, input: Line, doneAt: number) => {
      const id = `toolu_demo_${++toolSeq}`;
      line(at, { type: 'assistant', message: { content: [{ type: 'tool_use', id, name, input }] } });
      line(doneAt, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } });
    },
    report: (at: number, text: string) =>
      line(at, { type: 'assistant', message: { content: [{ type: 'text', text }], stop_reason: 'end_turn' } }),
  };
}

const a = session('demo-shop-api', '/work/shop-api', 0);
a.prompt(0, 'Checkout total is wrong when a coupon is applied. Fix it and make sure the tests pass.');
a.think(1);
a.todos(2, [
  ['Find coupon bug', 'in_progress'],
  ['Apply discount before tax', 'pending'],
  ['Fix rounding helper', 'pending'],
  ['All cart tests green', 'pending'],
]);
a.say(3, 'Let me look at how the cart computes totals.');
a.tool(4, 'Read', { file_path: '/work/shop-api/src/cart/total.ts' }, 4.2, 'export function total(...)');
a.tool(4.3, 'Read', { file_path: '/work/shop-api/src/cart/coupon.ts' }, 4.5, 'export function applyCoupon(...)');
a.tool(4.6, 'Grep', { pattern: 'applyCoupon' }, 4.9, 'src/cart/total.ts\nsrc/cart/coupon.ts');
a.think(5.5);
a.say(8, 'Found it: the coupon percent is taken from the taxed amount instead of the subtotal.');
a.tool(
  9,
  'Edit',
  {
    file_path: '/work/shop-api/src/cart/total.ts',
    old_string: 'const taxed = subtotal * (1 + TAX);\nconst discount = taxed * coupon.percent;\nreturn taxed - discount;',
    new_string: 'const discount = subtotal * coupon.percent;\nconst taxed = (subtotal - discount) * (1 + TAX);\nreturn round2(taxed);',
  },
  9.4,
  'ok',
);
a.tool(10, 'Bash', { command: 'npm test -- cart' }, 15, '> vitest run cart\n FAIL  test/cart.test.ts > coupon on taxed cart\n   expected 90.00, received 91.80\n Tests  1 failed | 23 passed', true);
a.think(16);
a.say(18, 'One test still expects the old rounding. Fixing the helper too.');
a.tool(
  19,
  'Edit',
  {
    file_path: '/work/shop-api/src/cart/round.ts',
    old_string: 'return Math.round(n * 100) / 100;',
    new_string: 'return Math.round((n + Number.EPSILON) * 100) / 100;',
  },
  19.3,
  'ok',
);
a.tool(20, 'Bash', { command: 'npm test -- cart' }, 24, '> vitest run cart\n ✓ test/cart.test.ts (24 tests)\n Tests  24 passed\n Duration  1.92s');
a.tool(
  25,
  'TodoWrite',
  {
    todos: [
      { content: 'Find coupon bug', status: 'completed' },
      { content: 'Apply discount before tax', status: 'completed' },
      { content: 'Fix rounding helper', status: 'completed' },
      { content: 'All cart tests green', status: 'completed' },
    ],
  },
  25.2,
  'ok',
);
a.say(27, 'Fixed: coupons now apply to the pre-tax subtotal, and all 24 cart tests pass.', true);

const b = session('demo-landing', '/work/landing-page', 2);
b.prompt(0, 'Research what makes a good pricing section and add one to the landing page.');
b.think(1);
b.tool(2.5, 'WebSearch', { query: 'pricing page best practices 2026' }, 5, 'results...');
b.tool(5.5, 'WebFetch', { url: 'https://example.com/pricing-guide', prompt: 'summarise' }, 8, 'summary...');
b.tool(9, 'Skill', { skill: 'frontend-design' }, 9.5, 'loaded');
b.think(10);
b.tool(12, 'Agent', { description: 'Draft pricing copy', subagent_type: 'general-purpose', prompt: '...' }, 17, 'Three tiers: Starter, Team, Studio');
b.tool(18, 'mcp__claude_ai_Figma__get_screenshot', { nodeId: '12:34' }, 19.5, 'image');
b.tool(
  20,
  'Write',
  {
    file_path: '/work/landing-page/src/components/Pricing.tsx',
    content:
      "export function Pricing() {\n  return (\n    <section id=\"pricing\">\n      <Tier name=\"Starter\" price={0} />\n      <Tier name=\"Team\" price={49} featured />\n      <Tier name=\"Studio\" price={149} />\n    </section>\n  );\n}",
  },
  25.5,
  'ok',
);
// The question stays open a while, as a real one does, so the demo shows someone waiting on you.
b.tool(26.5, 'AskUserQuestion', { questions: [{ question: 'Show prices in USD or MYR?' }] }, 44, 'MYR');
b.tool(
  45,
  'Edit',
  {
    file_path: '/work/landing-page/src/pages/index.tsx',
    old_string: '<Features />\n<Footer />',
    new_string: '<Features />\n<Pricing currency="MYR" />\n<Footer />',
  },
  45.3,
  'ok',
);
b.tool(46, 'Bash', { command: 'npm run build' }, 49, '> vite build\n✓ 142 modules transformed.\n✓ built in 1.84s');
b.compact(50);
b.say(52, 'Pricing section is live with three tiers, shown in MYR as you chose.', true);

const c = session('demo-growth', '/work/growth-plan', 4);
c.prompt(0, 'Brainstorm ways to grow signups. Use a team of agents, one angle each, then merge the best ideas.');
c.think(1);
c.todos(3, [
  ['Brief 14 research agents', 'in_progress'],
  ['Collect their reports', 'pending'],
  ['Merge into a shortlist', 'pending'],
]);
const ANGLES: ReadonlyArray<readonly [string, string, string]> = [
  ['Pricing experiments', 'general-purpose', 'WebSearch'],
  ['Onboarding friction', 'Explore', 'Read'],
  ['Referral loops', 'general-purpose', 'WebSearch'],
  ['SEO quick wins', 'general-purpose', 'WebFetch'],
  ['Competitor teardown', 'general-purpose', 'WebSearch'],
  ['Landing copy review', 'code-reviewer', 'Read'],
  ['Signup funnel data', 'general-purpose', 'Bash'],
  ['Email nurture ideas', 'general-purpose', 'WebSearch'],
  ['Community channels', 'general-purpose', 'WebSearch'],
  ['Free tier limits', 'Plan', 'Read'],
  ['Mobile signup UX', 'Explore', 'Grep'],
  ['Partnership leads', 'general-purpose', 'WebSearch'],
  ['Devil\'s advocate', 'general-purpose', 'Read'],
  ['Launch timing', 'general-purpose', 'WebSearch'],
];
ANGLES.forEach(([label, role, tool], i) => {
  const at = 5 + i * 0.35;
  c.tool(at, 'Agent', { description: label, subagent_type: role, prompt: '...', run_in_background: true }, at + 0.1, 'launched');
  const s = sub(c, `demo-agent-${i + 1}`, label, role);
  const t0 = at + 0.5;
  s.brief(t0, `Research angle: ${label}. Report three concrete ideas.`);
  s.think(t0 + 1.5);
  const input: Line =
    tool === 'Bash' ? { command: 'node scripts/funnel.js --last 30d' } : tool.startsWith('Web') ? { query: `${label} saas 2026`, url: 'https://example.com' } : { file_path: '/work/growth-plan/notes.md', pattern: 'signup' };
  const work = t0 + 3 + (i % 4);
  s.tool(work, tool, input, work + (tool.startsWith('Web') ? 2.5 : tool === 'Bash' ? 3 : 0.6));
  s.think(t0 + 8 + (i % 3));
  s.report(t0 + 12 + i * 0.9, `${label}: three ideas ready, best one first.`);
});
c.tool(12, 'SendMessage', { to: 'demo-agent-7', summary: 'Use last 30 days only', message: '...' }, 12.3, 'sent');
c.todos(14, [
  ['Brief 14 research agents', 'completed'],
  ['Collect their reports', 'in_progress'],
  ['Merge into a shortlist', 'pending'],
]);
c.think(20);
c.todos(32, [
  ['Brief 14 research agents', 'completed'],
  ['Collect their reports', 'completed'],
  ['Merge into a shortlist', 'in_progress'],
]);
c.tool(33, 'Write', { file_path: '/work/growth-plan/shortlist.md', content: '# Shortlist\n1. Referral credit\n2. Shorter signup form\n3. Free tier: 3 projects' }, 34, 'ok');
c.todos(35, [
  ['Brief 14 research agents', 'completed'],
  ['Collect their reports', 'completed'],
  ['Merge into a shortlist', 'completed'],
]);
c.say(36, 'Shortlist ready: referral credit, a shorter signup form, and a 3-project free tier.', true);

const lines = [...a.out, ...b.out, ...c.out].sort((x, y) => x.at - y.at).map((t) => JSON.stringify(t.line));
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'demo.jsonl');
writeFileSync(out, `${lines.join('\n')}\n`);
process.stdout.write(`wrote ${lines.length} lines to ${out}\n`);

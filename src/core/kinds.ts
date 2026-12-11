import type { ToolKind } from './types';

const BY_NAME: Readonly<Record<string, ToolKind>> = {
  Read: 'read',
  Grep: 'read',
  Glob: 'read',
  LS: 'read',
  NotebookRead: 'read',
  Edit: 'edit',
  MultiEdit: 'edit',
  Write: 'edit',
  NotebookEdit: 'edit',
  Bash: 'bash',
  PowerShell: 'bash',
  BashOutput: 'bash',
  KillShell: 'bash',
  Monitor: 'bash',
  TaskStop: 'bash',
  WebSearch: 'web',
  WebFetch: 'web',
  TodoWrite: 'plan',
  TaskCreate: 'plan',
  TaskUpdate: 'plan',
  EnterPlanMode: 'plan',
  Agent: 'agent',
  Task: 'agent',
  Workflow: 'agent',
  SendMessage: 'agent',
  Skill: 'skill',
  ToolSearch: 'skill',
  AskUserQuestion: 'ask',
  ExitPlanMode: 'ask',
};

export function toolKind(name: string): ToolKind {
  if (/^mcp__.*(chrome|browser|playwright|puppeteer)/i.test(name)) return 'browser';
  if (name === 'Artifact' || name === 'ArtifactData' || /^mcp__.*artifact/i.test(name)) return 'publish';
  if (/^mcp__.*(figma|canva|shader|_design)/i.test(name)) return 'design';
  if (name.startsWith('mcp__')) return 'mcp';
  return BY_NAME[name] ?? 'other';
}

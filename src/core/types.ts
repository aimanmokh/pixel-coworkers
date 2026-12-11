export type ToolKind =
  | 'read'
  | 'edit'
  | 'bash'
  | 'web'
  | 'plan'
  | 'agent'
  | 'skill'
  | 'mcp'
  | 'ask'
  | 'other';

export interface DiffLine {
  readonly sign: '+' | '-' | ' ';
  readonly text: string;
}

export type TodoStatus = 'pending' | 'in_progress' | 'completed';

export interface TodoItem {
  readonly text: string;
  readonly status: TodoStatus;
}

interface Base {
  readonly sid: string;
  readonly ts: number;
}

export type AgentEvent =
  | (Base & { readonly t: 'session'; readonly project: string; readonly lastActive: number; readonly title?: string })
  /** The session's AI-generated title, as shown in the Claude Code UI. */
  | (Base & { readonly t: 'title'; readonly title: string })
  | (Base & { readonly t: 'prompt'; readonly text: string })
  | (Base & { readonly t: 'interrupt' })
  | (Base & { readonly t: 'thinking' })
  | (Base & { readonly t: 'say'; readonly text: string })
  | (Base & {
      readonly t: 'tool_start';
      readonly id: string;
      readonly tool: string;
      readonly kind: ToolKind;
      readonly label: string;
      readonly lines: readonly DiffLine[];
      /** Recipient agent id or name, for messages between agents. */
      readonly target?: string;
    })
  | (Base & { readonly t: 'todos'; readonly items: readonly TodoItem[] })
  /** From the optional Notification hook: Claude is definitely waiting on the user. */
  | (Base & { readonly t: 'waiting'; readonly reason: 'permission' | 'input' })
  | (Base & {
      readonly t: 'subagent_start';
      readonly parent: string;
      readonly label: string;
      readonly role: string;
    })
  | (Base & {
      readonly t: 'tool_end';
      readonly id: string;
      readonly ok: boolean;
      readonly output: readonly string[];
      /** The user (or a permission rule) refused the call: not a failure of the work. */
      readonly denied?: boolean;
    })
  | (Base & { readonly t: 'turn_end' })
  | (Base & { readonly t: 'compact' })
  | (Base & { readonly t: 'api_error' });

export type EventType = AgentEvent['t'];

/** Messages the server sends to the browser. */
export type ServerMessage =
  | { readonly type: 'hello'; readonly mode: 'live' | 'replay'; readonly sessions: readonly AgentEvent[] }
  | { readonly type: 'event'; readonly event: AgentEvent };

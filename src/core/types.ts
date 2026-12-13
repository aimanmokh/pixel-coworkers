import type { ConfigName } from './configs';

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
  | 'browser'
  | 'publish'
  | 'design'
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
  /** `projectKey`: the layout key of the session's working folder (server-computed, docs/EDITOR.md). */
  | (Base & { readonly t: 'session'; readonly project: string; readonly lastActive: number; readonly title?: string; readonly projectKey?: string })
  /** The session's AI-generated title, as shown in the Claude Code UI. */
  | (Base & { readonly t: 'title'; readonly title: string })
  | (Base & { readonly t: 'prompt'; readonly text: string })
  | (Base & { readonly t: 'interrupt' })
  /** A thinking block. Claude Code saves the text only for some blocks (never for subagents). */
  | (Base & { readonly t: 'thinking'; readonly text?: string; readonly durationMs?: number })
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
      /** Started in the background (a dev server, a watcher): keeps running after the call returns. */
      readonly background?: boolean;
      /** Everything about the call worth reading in full (command, whole diff, prompt…), redacted. */
      readonly detail?: string;
    })
  | (Base & { readonly t: 'todos'; readonly items: readonly TodoItem[] })
  /** Things that arrive in the chat without a tool call: background task reports, agent messages, slash commands. */
  | (Base & { readonly t: 'notice'; readonly kind: 'task' | 'peer' | 'command'; readonly text: string })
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
      /** The whole result text (capped, redacted) for the session view. */
      readonly full?: string;
    })
  | (Base & { readonly t: 'turn_end' })
  /** From the optional SessionEnd hook: the session was closed, so its person can go home now. */
  | (Base & { readonly t: 'session_end' })
  /**
   * How full the context window is: the last prompt's size (input + cache) and the window it fits in.
   * The transcript does not state the window: `known` is false when 200k is only assumed.
   */
  | (Base & { readonly t: 'context'; readonly used: number; readonly limit: number; readonly known: boolean })
  | (Base & { readonly t: 'compact' })
  | (Base & { readonly t: 'api_error' });

export type EventType = AgentEvent['t'];

/** Messages the server sends to the browser. */
export type ServerMessage =
  | {
      readonly type: 'hello';
      readonly mode: 'live' | 'replay';
      readonly sessions: readonly AgentEvent[];
      /** Saved documents (the cast, the layout), already validated by the server. */
      readonly config?: Partial<Record<ConfigName, unknown>>;
      /** The workspace project the server was started for (extension folder, CLI --project), if any. */
      readonly project?: { readonly key: string; readonly name: string };
    }
  | { readonly type: 'event'; readonly event: AgentEvent }
  /** A document was saved (from any open view): apply it. */
  | { readonly type: 'config'; readonly name: ConfigName; readonly doc: unknown }
  /** A per-project layout (docs/EDITOR.md) was saved (doc) or deleted (null) under this key. */
  | { readonly type: 'layout'; readonly key: string; readonly doc: unknown };

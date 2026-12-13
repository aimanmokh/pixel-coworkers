export interface ReadmeOptions {
  readonly readFile: (path: string) => Buffer;
  readonly linkBase: string;
  readonly imageBase?: string;
}

export function processReadme(markdown: string, opts: ReadmeOptions): { text: string; inlined: string[] };

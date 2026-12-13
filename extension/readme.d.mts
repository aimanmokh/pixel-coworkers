export interface ReadmeOptions {
  readonly readFile: (path: string) => Buffer;
  readonly linkBase: string;
  readonly imageBase?: string;
  readonly inline?: boolean;
}

export interface ReadmeLimits {
  readonly readmeBytes: number;
  readonly dataUriBytes: number;
}

export const README_LIMITS: Readonly<ReadmeLimits & { mediaWarnBytes: number }>;

export function processReadme(
  markdown: string,
  opts: ReadmeOptions,
): { text: string; inlined: string[]; images: { path: string; bytes: number }[] };

export function listingReadme(rootMarkdown: string): string;

export function stageReadme(
  rootMarkdown: string,
  opts: ReadmeOptions,
): { text: string; inlined: string[]; images: { path: string; bytes: number }[] };

export function checkReadme(text: string, limits?: ReadmeLimits): void;

export function githubUrls(repository: { url: string; directory?: string }, ref: string): { imageBase: string; linkBase: string };

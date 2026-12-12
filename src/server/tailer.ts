import { open, stat } from 'node:fs/promises';
import { StringDecoder } from 'node:string_decoder';

const MAX_READ = 4 * 1024 * 1024;

/**
 * Follows an append-only JSONL file by byte offset. Only complete lines are
 * emitted; a partial trailing line (or a split multi-byte character) is kept
 * until the rest arrives. Polling is used instead of fs.watch alone because
 * watch events are unreliable on Windows.
 */
export class FileTailer {
  private decoder = new StringDecoder('utf8');
  private remainder = '';
  private busy = false;
  /** Byte offset just after the last complete line handed out: where a resume must start. */
  private lineStart: number;

  private constructor(
    readonly path: string,
    private offset: number,
    private readonly onLine: (line: string) => void,
  ) {
    this.lineStart = offset;
  }

  static async atEnd(path: string, onLine: (line: string) => void): Promise<FileTailer> {
    const { size } = await stat(path);
    return new FileTailer(path, size, onLine);
  }

  static atStart(path: string, onLine: (line: string) => void): FileTailer {
    return new FileTailer(path, 0, onLine);
  }

  /** Pick up again at a byte offset from position(), e.g. after the file was let go for a while. */
  static at(path: string, offset: number, onLine: (line: string) => void): FileTailer {
    return new FileTailer(path, offset, onLine);
  }

  /** Byte offset of the first character not yet emitted (a held-back partial line counts as unread). */
  position(): number {
    return this.lineStart;
  }

  async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.readNew();
    } finally {
      this.busy = false;
    }
  }

  private async readNew(): Promise<void> {
    const { size } = await stat(this.path);
    if (size < this.offset) this.reset();
    if (size === this.offset) return;
    const length = Math.min(size - this.offset, MAX_READ);
    const handle = await open(this.path, 'r');
    try {
      const buf = Buffer.alloc(length);
      const { bytesRead } = await handle.read(buf, 0, length, this.offset);
      this.offset += bytesRead;
      this.consume(this.decoder.write(buf.subarray(0, bytesRead)));
    } finally {
      await handle.close();
    }
  }

  private consume(chunk: string): void {
    const parts = (this.remainder + chunk).split('\n');
    const rest = parts.pop() ?? '';
    this.remainder = rest.length > MAX_READ ? '' : rest;
    for (const part of parts) {
      this.lineStart += Buffer.byteLength(part, 'utf8') + 1;
      const line = part.trim();
      if (line) this.onLine(line);
    }
  }

  private reset(): void {
    this.offset = 0;
    this.lineStart = 0;
    this.remainder = '';
    this.decoder = new StringDecoder('utf8');
  }
}

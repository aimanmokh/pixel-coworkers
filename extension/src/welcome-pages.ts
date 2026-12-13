import * as vscode from 'vscode';

/**
 * The first-run welcome across the office pages (the bottom-panel view and the editor tab). What
 * the user chose in it is kept in globalState: closed with "Don't show this again" ticked (seen),
 * or unticked (show it again). When one page closes its welcome the others close theirs, so it is
 * never answered twice. "Pixel Coworkers: Show Welcome" opens it in the view, which it focuses: straight
 * away when the view is already there, else as the view first opens.
 */

const KEY = 'bullpen.welcomeSeen';

export interface WelcomeFlags {
  readonly welcomeSeen: boolean;
  readonly welcomeAgain: boolean;
  readonly showWelcome?: true;
}

export class WelcomePages {
  private readonly pages = new Set<vscode.Webview>();
  private view: vscode.Webview | null = null;
  private asked = false;

  constructor(private readonly state: () => vscode.Memento | null) {}

  /** What a page about to load needs to know; the view also takes a pending Show Welcome. */
  flags(isView: boolean): WelcomeFlags {
    const v = this.state()?.get<unknown>(KEY);
    const flags = { welcomeSeen: v === true, welcomeAgain: v === 'again' };
    if (!isView || !this.asked) return flags;
    this.asked = false;
    return { ...flags, showWelcome: true };
  }

  add(page: vscode.Webview, isView: boolean): vscode.Disposable {
    this.pages.add(page);
    if (isView) this.view = page;
    return new vscode.Disposable(() => {
      this.pages.delete(page);
      if (this.view === page) this.view = null;
    });
  }

  /** A page's welcome closed, with the box ticked or not. */
  closed(from: vscode.Webview, dontShow: boolean): void {
    void this.state()?.update(KEY, dontShow ? true : 'again');
    for (const page of this.pages) if (page !== from) void page.postMessage({ type: 'welcomeClosed' });
  }

  async show(): Promise<void> {
    const view = this.view;
    if (!view) this.asked = true;
    await vscode.commands.executeCommand('bullpen.office.focus');
    if (view) void view.postMessage({ type: 'showWelcome' });
  }
}

# Publishing Bullpen

Type your access tokens yourself, at the prompt. Never put a token in a file, a commit, an
environment file or a chat. Placeholders below look like `<this>`.

## How README images work

The packaged README does not carry its images. VS Code's extension page and Open VSX show only
the alt text for embedded (data URI) images of any real size, so the package links them over
https instead, to the raw files in the public GitHub repository:

    https://raw.githubusercontent.com/aimanmokh/bullpen/<ref>/extension/media/<file>

The repository root is the `bullpen/` folder, so the media sit at `extension/media/` in it
(`package.json` `repository.directory` is `extension`). `<ref>` is `main` unless you set
`BULLPEN_IMAGE_REF` (a branch or tag). `media/` itself is not shipped in the `.vsix`.

Settings for `npm run package` in `extension/`:

| Variable | Effect |
| --- | --- |
| `BULLPEN_IMAGE_REF=v0.9.0` | Link images (and relative links) at that tag or branch. Default `main`. |
| `BULLPEN_IMAGE_BASE=https://...` | Link images under any other https folder that mirrors `extension/`. |
| `BULLPEN_INLINE_IMAGES=1` | Old behaviour: embed images as data URIs. Only for tiny images. |

Packaging fails if the packaged README is over 200 KB or embeds a data-URI image over 16 KB. It
warns if `extension/media/` totals over 2 MB, because every reader of the page downloads them.

README images: PNG, JPEG, GIF or WebP (no SVG), linked relatively, e.g.
`![The office](media/office.png)`, and committed to the repository.

## First release

### 1. Create the public repository

On https://github.com/new, create `aimanmokh/bullpen`: **Public**, and no README, licence or
.gitignore (the project has them). Leave it empty.

### 2. Push (only once you have decided to)

In the repository root (`bullpen/`), with the release branch checked out (there is no local `main`
yet; this push creates `main` on GitHub from it):

    git remote add origin https://github.com/aimanmokh/bullpen.git
    git push -u origin HEAD:main
    git tag v0.9.0
    git push origin v0.9.0

Git asks for your GitHub credentials (or opens a browser). Check on github.com that
`extension/media/hero.gif` opens.

### 3. Build and package with the image base

1. In `extension/package.json`, check `version`, and add a matching section to the top of the
   root `CHANGELOG.md` (it ships as the Changelog tab).
2. In the repository root: `npx vite build`.
3. In `extension/`, pin the images to the tag you pushed and package:

       BULLPEN_IMAGE_REF=v0.9.0 npm run package

   PowerShell: `$env:BULLPEN_IMAGE_REF="v0.9.0"; npm run package`.

   This writes `extension/bullpen.vsix` and prints the README size and where the images point.
4. Check what ships: `npm run ls` in `extension/`. Expect only `readme.md`, `LICENSE.txt`,
   `ThirdPartyNotices.txt`, `changelog.md`, `icon.png`, `package.json`, `dist/extension.js` and
   `web/` (`index.html`, `demo.jsonl`, `assets/`). About 0.4 MB.

### 4. Verify the README shows its images

Open `extension/.stage/readme.md` (written by the package step) in VS Code and run **Markdown:
Open Preview** (Ctrl+Shift+V). Every image must show. If one shows only its alt text, open its
`https://raw.githubusercontent.com/...` address in a browser: a 404 means the file or tag is not
pushed yet, or the repository is still private.

### 5. Publish to Open VSX

First time only:

1. Create an Eclipse account at https://accounts.eclipse.org/user/register. In the **GitHub
   Username** field, enter the GitHub account you will sign in to Open VSX with.
2. Go to https://open-vsx.org, sign in with that GitHub account, open your avatar menu, then
   **Settings**. Link the Eclipse account there, then sign the **Publisher Agreement**.
3. In **Settings > Access Tokens**, click **Generate New Token**, describe it (e.g. "bullpen
   publish") and copy it. It is shown only once. Treat it like a password.
4. Create the namespace. It must equal `"publisher"` in `package.json` (`bullpen`). In
   `extension/`, type:

       npx ovsx create-namespace bullpen -p <your token>

   If the name is taken, pick another (e.g. `aimanmokh`), set `"publisher"` to it, and package
   again.

Then, in `extension/`, type:

    npx ovsx publish bullpen.vsix -p <your token>

Verify https://open-vsx.org/extension/bullpen/bullpen (processing can take a few minutes): the
version and the Preview tag, the icon, the README with its images, the Changelog tab, the MIT
licence, and the Repository and Issues links. Then install it in VS Code and check the extension
page there shows the images too.

Optional: to get the "verified" shield, claim the namespace by opening an issue at
https://github.com/EclipseFdn/open-vsx.org/issues (template "Claim namespace ownership").

## Updates

1. Raise `version` (e.g. 0.9.1) and add a CHANGELOG entry. A published version cannot be
   replaced: every upload needs a new number.
2. Commit, push, then tag and push the tag (`git tag v0.9.1`, `git push origin v0.9.1`).
3. `npx vite build` in the root, then `BULLPEN_IMAGE_REF=v0.9.1 npm run package` in `extension/`.
4. `npx ovsx publish bullpen.vsix -p <your token>`.
5. When the release is stable, remove `"preview": true` (and consider 1.0.0).

## VS Code Marketplace (later)

1. Sign in to https://dev.azure.com with a Microsoft account and create an organization (any name).
2. In it, go to **User settings > Personal access tokens > New Token**. Set Organization to **All
   accessible organizations** and scope to **Marketplace > Manage**, then copy the token.
3. Create the publisher at https://marketplace.visualstudio.com/manage/createpublisher with ID
   `bullpen`. Its ID must equal `"publisher"`. If `bullpen` is taken, use the same fallback as on
   Open VSX for both stores, so the extension ID stays the same everywhere.
4. Package as above (images linked at the release tag).
5. In `extension/`, run `npx vsce login bullpen` (it asks for the token), then
   `npx vsce publish --packagePath bullpen.vsix`.
6. For updates: raise the version, package, and run `npx vsce publish --packagePath bullpen.vsix`
   and `npx ovsx publish bullpen.vsix -p <your token>`.

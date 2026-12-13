# Publishing Pixel Coworkers

Type your access tokens yourself, at the prompt. Never put a token in a file, a commit, an
environment file or a chat. Placeholders below look like `<this>`.

The extension ID is `aimanmokh.pixel-coworkers` (`"publisher"` and `"name"` in
`extension/package.json`). Internal names stay as they were, so existing users keep their
settings and data: command IDs and settings are `bullpen.*`, data lives in `~/.bullpen`, the CLI
command is `bullpen`, and the `BULLPEN_*` packaging variables below keep their names.

## How README images work

The packaged README does not carry its images. VS Code's extension page and Open VSX show only
the alt text for embedded (data URI) images of any real size, so the package links them over
https instead, to the raw files in the public GitHub repository:

    https://raw.githubusercontent.com/aimanmokh/pixel-coworkers/<ref>/extension/media/<file>

The repository root is the local `bullpen/` folder, so the media sit at `extension/media/` in it
(`package.json` `repository.directory` is `extension`). `<ref>` is `main` unless you set
`BULLPEN_IMAGE_REF` (a branch or tag). `media/` itself is not shipped in the `.vsix`.

Settings for `npm run package` in `extension/`:

| Variable | Effect |
| --- | --- |
| `BULLPEN_IMAGE_REF=v1.0.0` | Link images (and relative links) at that tag or branch. Default `main`. |
| `BULLPEN_IMAGE_BASE=https://...` | Link images under any other https folder that mirrors `extension/`. |
| `BULLPEN_INLINE_IMAGES=1` | Old behaviour: embed images as data URIs. Only for tiny images. |

Packaging fails if the packaged README is over 200 KB or embeds a data-URI image over 16 KB. It
warns if `extension/media/` totals over 2 MB, because every reader of the page downloads them.

The listing README is generated from the repository's root `README.md`; there is no separate
`extension/README.md` to edit. Staging rewrites `extension/media/` to `media/` and then links the
images as above. README images: PNG, JPEG, GIF or WebP (no SVG), linked from the root README as
`![The office](extension/media/office.png)`, and committed to the repository. Other links in the
root README must be absolute (`https://github.com/aimanmokh/pixel-coworkers/blob/main/...`);
staging fails on a relative one.

## First release (1.0.0)

### 1. Create the public repository (you)

On https://github.com/new, create `aimanmokh/pixel-coworkers`: **Public**, and no README, licence
or .gitignore (the project has them). Leave it empty.

### 2. Push the work branch to `main` (only once you have given the go-ahead)

In the repository root (`bullpen/`), with the release branch (`<work-branch>`) checked out. There
is no local `main`; this push creates `main` on GitHub from it:

    git remote add origin https://github.com/aimanmokh/pixel-coworkers.git
    git push -u origin <work-branch>:main

Git asks for your GitHub credentials (or opens a browser). Check on github.com that
`extension/media/hero.gif` opens.

### 3. Tag, then package with the images pinned to the tag

1. Check `version` in `extension/package.json` (`1.0.0`) and the matching top section of the root
   `CHANGELOG.md` (it ships as the Changelog tab).
2. Tag the pushed commit and push the tag:

       git tag v1.0.0
       git push origin v1.0.0

3. In the repository root: `npx vite build`.
4. In `extension/`:

       BULLPEN_IMAGE_REF=v1.0.0 npm run package

   PowerShell: `$env:BULLPEN_IMAGE_REF="v1.0.0"; npm run package`.

   This writes `extension/pixel-coworkers.vsix` and prints the README size and where the images
   point (`https://raw.githubusercontent.com/aimanmokh/pixel-coworkers/v1.0.0/extension/`).
5. Check what ships: `npm run ls` in `extension/`. Expect only `readme.md`, `LICENSE.txt`,
   `ThirdPartyNotices.txt`, `changelog.md`, `icon.png`, `package.json`, `dist/extension.js` and
   `web/` (`index.html`, `demo.jsonl`, `assets/`).

### 4. Check `.stage/readme.md`

Open `extension/.stage/readme.md` (written by the package step) in VS Code and run **Markdown:
Open Preview** (Ctrl+Shift+V). Every image must show, and every image address must contain
`aimanmokh/pixel-coworkers/v1.0.0/`. If one shows only its alt text, open its
`https://raw.githubusercontent.com/...` address in a browser: a 404 means the file or tag is not
pushed yet, or the repository is still private.

### 5. Create the Open VSX namespace and publish

First time only:

1. Create an Eclipse account at https://accounts.eclipse.org/user/register. In the **GitHub
   Username** field, enter the GitHub account you will sign in to Open VSX with.
2. Go to https://open-vsx.org, sign in with that GitHub account, open your avatar menu, then
   **Settings**. Link the Eclipse account there, then sign the **Publisher Agreement**.
3. In **Settings > Access Tokens**, click **Generate New Token**, describe it (e.g.
   "pixel-coworkers publish") and copy it. It is shown only once. Treat it like a password.
4. Create the namespace `aimanmokh` (it must equal `"publisher"` in `package.json`). In
   `extension/`, type the token yourself:

       npx ovsx create-namespace aimanmokh -p <token>

Then, in `extension/`, type:

    npx ovsx publish <file>.vsix -p <token>

where `<file>.vsix` is `pixel-coworkers.vsix` from step 3 and `<token>` is your token.

Verify https://open-vsx.org/extension/aimanmokh/pixel-coworkers (processing can take a few
minutes): version 1.0.0, the display name "Pixel Coworkers: See Your Claude Code Agents", the
icon, the README with its images, the Changelog tab, the MIT licence, and the Repository and
Issues links. Then install it in VS Code and check the extension page there shows the images too.

Optional: to get the "verified" shield, claim the namespace by opening an issue at
https://github.com/EclipseFdn/open-vsx.org/issues (template "Claim namespace ownership").

## Updates

1. Raise `version` (e.g. 1.0.1) and add a CHANGELOG entry. A published version cannot be
   replaced: every upload needs a new number.
2. Commit, push, then tag and push the tag (`git tag v<version>`, `git push origin v<version>`).
3. `npx vite build` in the root, then `BULLPEN_IMAGE_REF=v<version> npm run package` in `extension/`.
4. Check `extension/.stage/readme.md`, then `npx ovsx publish <file>.vsix -p <token>`.

## VS Code Marketplace (later)

1. Sign in to https://dev.azure.com with a Microsoft account and create an organization (any name).
2. In it, go to **User settings > Personal access tokens > New Token**. Set Organization to **All
   accessible organizations** and scope to **Marketplace > Manage**, then copy the token.
3. Create the publisher at https://marketplace.visualstudio.com/manage/createpublisher with ID
   `aimanmokh`. Its ID must equal `"publisher"`, so the extension ID is the same in both stores.
4. Package as above (images linked at the release tag).
5. In `extension/`, run `npx vsce login aimanmokh` (it asks for the token), then
   `npx vsce publish --packagePath <file>.vsix`.
6. For updates: raise the version, package, and run `npx vsce publish --packagePath <file>.vsix`
   and `npx ovsx publish <file>.vsix -p <token>`.

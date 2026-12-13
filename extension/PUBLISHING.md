# Publishing Bullpen

Type your access tokens yourself, at the prompt or in an environment variable. Never put a token
in a file, a commit or a chat.

## Before every release

1. In `extension/package.json`, set `version`. Add a matching section at the top of the root
   `CHANGELOG.md`; it ships as the Changelog tab.
2. Build: in the repo root, run `npx vite build`; then, in `extension/`, run `npm run package`. This
   writes `extension/bullpen.vsix`.
3. Check what will ship: `npm run ls` in `extension/`. Expect README, LICENSE, ThirdPartyNotices,
   CHANGELOG, `icon.png`, `package.json`, `dist/extension.js` and `web/`.

README images: put them in `extension/media/` (PNG, JPEG, GIF or WebP; no SVG) and link them
relatively, e.g. `![The office](media/office.png)`. The package step embeds them in the packaged
README, so they show on Open VSX even while the GitHub repository is private. Keep them small:
together, under about 1 MB. Once the repository is public, you can link them instead of embedding
them:

    BULLPEN_IMAGE_BASE=https://raw.githubusercontent.com/aimanmokh/bullpen/v0.9.0/extension/ npm run package

(PowerShell: `$env:BULLPEN_IMAGE_BASE="https://..."; npm run package`.) Push the `v0.9.0` tag
first, so the images exist at that address.

## Open VSX (first time)

1. Create an Eclipse account at https://accounts.eclipse.org/user/register. In the **GitHub
   Username** field, enter the GitHub account you will sign in to Open VSX with.
2. Go to https://open-vsx.org, sign in with that GitHub account, open your avatar menu, then
   **Settings**. Link the Eclipse account there, then sign the **Publisher Agreement**.
3. In **Settings > Access Tokens**, click **Generate New Token**, describe it (e.g. "bullpen
   publish") and copy it. It is shown only once. Treat it like a password.
4. Create the namespace. It must equal `"publisher"` in `package.json` (`bullpen`). In
   `extension/`, run:

       npx ovsx create-namespace bullpen -p <your token>

   If that says the name is taken, pick another namespace (e.g. `aimanmokh`), set `"publisher"` to
   it, and package again.
5. Publish one of two ways:
   - Upload: if your open-vsx.org **Settings** page has an **Extensions** tab with an upload
     button, upload `bullpen.vsix` there. If it has no upload button, use the CLI.
   - CLI: in `extension/`, run `npx ovsx publish bullpen.vsix -p <your token>`.
6. Verify https://open-vsx.org/extension/bullpen/bullpen. Check that the version reads 0.9.0 and
   shows the Preview tag. Check the icon, the README with its images, the Changelog tab, the MIT
   licence, and the Repository and Issues links. The links 404 until github.com/aimanmokh/bullpen is
   public. Processing can take a few minutes.
7. Optional: to get the "verified" shield, claim the namespace by opening an issue at
   https://github.com/EclipseFdn/open-vsx.org/issues (template "Claim namespace ownership").

## Updates

1. Raise `version` (e.g. 0.9.1), add a CHANGELOG entry, then build and package as above.
2. Run `npx ovsx publish bullpen.vsix -p <your token>`, or upload the file. A published version
   cannot be replaced: every upload needs a new version number.
3. When the release is stable, remove `"preview": true` (and consider 1.0.0).

## VS Code Marketplace (later)

1. Sign in to https://dev.azure.com with a Microsoft account and create an organization (any name).
2. In it, go to **User settings > Personal access tokens > New Token**. Set Organization to **All
   accessible organizations** and scope to **Marketplace > Manage**, then copy the token.
3. Create the publisher at https://marketplace.visualstudio.com/manage/createpublisher with ID
   `bullpen`. Its ID must equal `"publisher"`. If `bullpen` is taken, use the same fallback as on
   Open VSX for both stores, so the extension ID stays the same everywhere.
4. Package with `BULLPEN_IMAGE_BASE` set (above). This links the images to the public repository
   instead of embedding them, which is the safer form for the Marketplace.
5. In `extension/`, run `npx vsce login bullpen` (it asks for the token), then
   `npx vsce publish --packagePath bullpen.vsix`.
6. For updates: raise the version, package, and run `npx vsce publish --packagePath bullpen.vsix`
   and `npx ovsx publish bullpen.vsix -p <your token>`.

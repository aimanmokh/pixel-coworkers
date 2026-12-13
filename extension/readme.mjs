import { extname, posix } from 'node:path';

/**
 * The README that goes into the .vsix. Neither VS Code nor Open VSX serves files from the package
 * for the README, and VS Code's extension page does not show large data-URI images (only their
 * alt text). So relative images are pointed at `imageBase`: an https folder holding the extension
 * folder's files, by default the raw GitHub files of the public repository (`githubUrls`).
 * Inlining as data URIs is an explicit opt-in (`inline: true`) for tiny images only; `checkReadme`
 * enforces the size limits. Relative links go to `linkBase`.
 */

/** Packaging fails above these; the media total only warns (media/ does not ship in the VSIX). */
export const README_LIMITS = Object.freeze({ readmeBytes: 200 * 1024, dataUriBytes: 16 * 1024, mediaWarnBytes: 2 * 1024 * 1024 });

const IMAGE_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp' };
const MD_IMAGE = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g;
const MD_LINK = /(?<!!)\[([^\]]*)\]\(([^)\s]+)\)/g;
const HTML_IMG_SRC = /(<img\b[^>]*?\bsrc=)(["'])([^"']+)\2/gi;

const isAbsolute = (link) => /^[a-z][a-z0-9+.-]*:/i.test(link) || link.startsWith('//');
const escapeAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** A relative link as a clean path inside the extension folder; throws if it climbs out. */
function localPath(link) {
  const clean = posix.normalize(decodeURI(link.split(/[?#]/)[0]).replace(/^\.\//, ''));
  if (clean.startsWith('..') || posix.isAbsolute(clean)) throw new Error(`README: "${link}" points outside the extension folder.`);
  return clean;
}

function checkRemoteImage(src) {
  if (!/^https:\/\//i.test(src)) throw new Error(`README: image "${src.slice(0, 60)}" must be https or a file in the extension folder.`);
  if (/\.svg(?:[?#]|$)/i.test(src)) throw new Error(`README: SVG image "${src}" is not allowed by the marketplaces; use PNG.`);
}

/**
 * @param {string} markdown
 * Every relative image must exist (read through `readFile`), whichever mode is used.
 * @param {string} markdown
 * @param {{ readFile: (path: string) => Buffer, linkBase: string, imageBase?: string, inline?: boolean }} opts
 * @returns {{ text: string, inlined: string[], images: { path: string, bytes: number }[] }}
 */
export function processReadme(markdown, opts) {
  if (!opts.imageBase && !opts.inline) throw new Error('README: give an https imageBase, or inline: true to embed images as data URIs.');
  const inlined = [];
  const images = [];
  const imageUrl = (link) => {
    if (isAbsolute(link)) {
      checkRemoteImage(link);
      return link;
    }
    const path = localPath(link);
    const type = IMAGE_TYPES[extname(path).toLowerCase()];
    if (!type) throw new Error(`README: image "${link}" must be PNG, JPEG, GIF or WebP.`);
    const data = opts.readFile(path);
    images.push({ path, bytes: data.length });
    if (opts.imageBase) return new URL(path, withSlash(opts.imageBase)).href;
    inlined.push(path);
    return `data:${type};base64,${data.toString('base64')}`;
  };
  // HTML <img> first, so the tags made from Markdown images below are not processed twice.
  const text = markdown
    .replace(HTML_IMG_SRC, (_, head, quote, src) => `${head}${quote}${imageUrl(src)}${quote}`)
    .replace(MD_IMAGE, (_, alt, link, title) => {
      const titleAttr = title ? ` title="${escapeAttr(title)}"` : '';
      return `<img src="${imageUrl(link)}" alt="${escapeAttr(alt)}"${titleAttr}>`;
    })
    .replace(MD_LINK, (all, label, link) =>
      isAbsolute(link) || link.startsWith('#') ? all : `[${label}](${new URL(localPath(link), withSlash(opts.linkBase)).href})`,
    );
  return { text, inlined, images };
}

/** Image paths in the root README.md, which sits one folder above the extension. */
const ROOT_MEDIA_MD = /(!\[[^\]]*\]\()extension\/media\//g;
const ROOT_MEDIA_HTML = /(<img\b[^>]*?\bsrc=["'])extension\/media\//gi;

/**
 * The listing README, generated from the repository's root README.md (the one file people edit):
 * images under `extension/media/` become `media/`, relative to the extension folder, and nothing
 * else changes. Any other relative link would point somewhere different on GitHub and on the
 * listing, so it throws: use an absolute https://github.com/... URL instead.
 * @param {string} rootMarkdown
 * @returns {string}
 */
export function listingReadme(rootMarkdown) {
  const text = rootMarkdown.replace(ROOT_MEDIA_MD, '$1media/').replace(ROOT_MEDIA_HTML, '$1media/');
  const targets = [...text.matchAll(MD_IMAGE)].map((m) => m[2]).concat([...text.matchAll(HTML_IMG_SRC)].map((m) => m[3]));
  for (const link of targets) {
    if (!isAbsolute(link) && !link.startsWith('media/')) throw new Error(`README.md: image "${link}" must be under extension/media/ or an https URL.`);
  }
  for (const [, , link] of text.matchAll(MD_LINK)) {
    if (!isAbsolute(link) && !link.startsWith('#')) throw new Error(`README.md: link "${link}" is relative; use an absolute https://github.com/... URL so it works on GitHub and on the listing.`);
  }
  return text;
}

/**
 * The packaged README from the root README.md: `listingReadme`, then `processReadme`.
 * @param {string} rootMarkdown
 * @param {{ readFile: (path: string) => Buffer, linkBase: string, imageBase?: string, inline?: boolean }} opts
 */
export function stageReadme(rootMarkdown, opts) {
  return processReadme(listingReadme(rootMarkdown), opts);
}

/**
 * Throws if the packaged README is too big for the extension pages, or embeds a data-URI image
 * over the small limit (VS Code shows only the alt text for those).
 * @param {string} text
 * @param {{ readmeBytes: number, dataUriBytes: number }} [limits]
 */
export function checkReadme(text, limits = README_LIMITS) {
  const size = Buffer.byteLength(text, 'utf8');
  if (size > limits.readmeBytes) {
    throw new Error(`README: the packaged readme is ${kb(size)}, over the ${kb(limits.readmeBytes)} limit. Link images over https instead of inlining them.`);
  }
  for (const [uri] of text.matchAll(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi)) {
    if (uri.length > limits.dataUriBytes) {
      throw new Error(`README: a data-URI image is ${kb(uri.length)}, over the ${kb(limits.dataUriBytes)} limit. VS Code shows only its alt text; link it over https.`);
    }
  }
}

const GITHUB_REPO = /^(?:git\+)?https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/;
const SAFE_REF = /^[\w][\w./-]*$/;

/**
 * Where the README's images and links point on GitHub, from package.json `repository`
 * ({ url, directory }) and a branch or tag, e.g. images at
 * https://raw.githubusercontent.com/<owner>/<repo>/<ref>/<directory>/.
 * @param {{ url: string, directory?: string }} repository
 * @param {string} ref
 * @returns {{ imageBase: string, linkBase: string }}
 */
export function githubUrls(repository, ref) {
  const match = GITHUB_REPO.exec(repository?.url ?? '');
  if (!match) throw new Error(`package.json repository.url "${repository?.url}" is not an https github.com repository.`);
  if (!SAFE_REF.test(ref) || ref.includes('..')) throw new Error(`Image ref "${ref}" is not a valid branch or tag name.`);
  const [, owner, repo] = match;
  const dir = (repository.directory ?? '').replace(/^\/+|\/+$/g, '');
  const sub = dir ? `${dir}/` : '';
  return {
    imageBase: `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${sub}`,
    linkBase: `https://github.com/${owner}/${repo}/blob/${ref}/${sub}`,
  };
}

function kb(bytes) {
  return `${Math.round(bytes / 1024)} KB`;
}

function withSlash(base) {
  if (!/^https:\/\//i.test(base)) throw new Error(`README: base URL "${base}" must be https.`);
  return base.endsWith('/') ? base : `${base}/`;
}

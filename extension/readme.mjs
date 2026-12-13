import { extname, posix } from 'node:path';

/**
 * The README that goes into the .vsix. Open VSX renders the README text as-is: it does not serve
 * other files from the package and it does not resolve relative paths, and vsce's default rewrite
 * points relative images at github.com/<repo>/raw/HEAD/<path> (no subfolder, and 404 while the
 * repository is private). So relative images are either inlined as data URIs (default: renders on
 * day one, wherever the README is shown) or pointed at `imageBase` (an https folder URL, e.g. the
 * raw files of a release tag once the repository is public). Relative links go to `linkBase`.
 */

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
 * @param {{ readFile: (path: string) => Buffer, linkBase: string, imageBase?: string }} opts
 * @returns {{ text: string, inlined: string[] }}
 */
export function processReadme(markdown, opts) {
  const inlined = [];
  const imageUrl = (link) => {
    if (isAbsolute(link)) {
      checkRemoteImage(link);
      return link;
    }
    const path = localPath(link);
    const type = IMAGE_TYPES[extname(path).toLowerCase()];
    if (!type) throw new Error(`README: image "${link}" must be PNG, JPEG, GIF or WebP.`);
    if (opts.imageBase) return new URL(path, withSlash(opts.imageBase)).href;
    inlined.push(path);
    return `data:${type};base64,${opts.readFile(path).toString('base64')}`;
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
  return { text, inlined };
}

function withSlash(base) {
  if (!/^https:\/\//i.test(base)) throw new Error(`README: base URL "${base}" must be https.`);
  return base.endsWith('/') ? base : `${base}/`;
}

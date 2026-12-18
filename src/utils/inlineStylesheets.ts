// html2canvas renders a copy of the page inside a hidden iframe, and that copy re-downloads
// every <link> stylesheet. If the second download fails or is cut short (blocked, challenged,
// a stale tab after a deploy, extensions rewriting the page), the image loses styles that the
// live page has. These helpers copy the rules the live page already parsed into the copy.

const RELATIVE_URL_REGEX = /url\(\s*(['"]?)(?![a-z][a-z0-9+.-]*:|\/|#)([^'")]+)\1\s*\)/gi;

// rules from a linked sheet keep url() paths relative to the sheet, not the page
const resolveRelativeUrls = (cssText: string, baseHref: string | null) => {
  if (!baseHref) return cssText;
  return cssText.replace(RELATIVE_URL_REGEX, (match, quote, path) => {
    try {
      return `url(${quote}${new URL(path, baseHref).href}${quote})`;
    } catch {
      return match;
    }
  });
};

// returns null when the sheet can't be read (cross-origin without CORS)
const getSheetCss = (sheet: CSSStyleSheet): string | null => {
  let rules: CSSRuleList;
  try {
    rules = sheet.cssRules;
  } catch {
    return null;
  }

  let css = "";
  for (const rule of Array.from(rules)) {
    // an @import in the middle of a <style> would be ignored, so inline what it imports
    if (rule instanceof CSSImportRule && rule.styleSheet) {
      const importedCss = getSheetCss(rule.styleSheet);
      if (importedCss === null) {
        css += rule.cssText;
        continue;
      }
      const media = rule.media?.mediaText;
      css += media ? `@media ${media}{${importedCss}}` : importedCss;
      continue;
    }
    css += rule.cssText;
  }

  return resolveRelativeUrls(css, sheet.href);
};

const makeStyleElement = (doc: Document, css: string, media?: string) => {
  const style = doc.createElement("style");
  if (media) style.media = media;
  style.textContent = css;
  return style;
};

export const inlineStylesheetsIntoClone = async (clonedDocument: Document) => {
  const liveLinks = Array.from(
    document.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet"]'),
  );
  const clonedLinks = Array.from(
    clonedDocument.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet"]'),
  );

  // the clone keeps the same <link> elements in the same order; if it doesn't, leave them be
  if (liveLinks.length === clonedLinks.length) {
    liveLinks.forEach((liveLink, i) => {
      const sheet = liveLink.sheet;
      if (!sheet || sheet.disabled) return;

      const css = getSheetCss(sheet);
      if (css === null) return; // unreadable: keep the clone's own <link>

      // replace in place, so the order of the cascade stays the same
      const clonedLink = clonedLinks[i];
      clonedLink.replaceWith(makeStyleElement(clonedDocument, css, liveLink.media));
    });
  }

  // sheets attached by scripts through adoptedStyleSheets are not copied by html2canvas
  const adopted = document.adoptedStyleSheets ?? [];
  const adoptedCss = adopted
    .map((sheet) => getSheetCss(sheet))
    .filter((css): css is string => !!css)
    .join("");

  if (adoptedCss) {
    clonedDocument.head.appendChild(makeStyleElement(clonedDocument, adoptedCss));
  }

  // the new <style> elements re-register @font-face rules: lay out the page so the fonts
  // start loading, then wait for them, or the image may be drawn with fallback fonts
  void clonedDocument.body?.offsetHeight;
  await clonedDocument.fonts?.ready;
};

import "./share.scss";

import { ARBadge, ImageShareActions, RegionBadge } from "../../components";
import React, { useEffect, useMemo } from "react";
import type { Options } from "html2canvas";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { StygianModal } from "./StygianHistoryParts";
import { faUser } from "@fortawesome/free-solid-svg-icons";

// ------------------------------------------------------------------
// Header of the shared image. Rendered hidden next to the tab's content
// and only shown in html2canvas's clone (see .sh-share-capture in share.scss)
// ------------------------------------------------------------------

type StygianShareHeaderProps = {
  uid?: string;
  account?: any | null;
  namecardURL?: string | null;
};

export const StygianShareHeader: React.FC<StygianShareHeaderProps> = ({
  uid,
  account,
  namecardURL,
}) => {
  const playerInfo = account?.playerInfo;
  const pfp: string | undefined = account?.profilePictureLink;

  // own URL: the page's background loaded the namecard without CORS, and
  // reusing that cached copy would leave it out of the canvas
  const style = namecardURL
    ? ({ backgroundImage: `url(${getShareNamecardURL(namecardURL)})` } as React.CSSProperties)
    : undefined;

  return (
    <div className="sh-share-header" translate="no">
      {style && <div className="sh-share-namecard" style={style} />}
      <div className="genshin-user-card-wrapper expanded">
        <div className="genshin-user-card">
          <div style={{ display: "flex" }}>
            {pfp ? (
              <img alt="" className="profile-picture" src={pfp} />
            ) : (
              <FontAwesomeIcon className="default-picture" icon={faUser} size="1x" />
            )}
          </div>
          <div className="genshin-card-content">
            <div className="genshin-card-top-row">
              <div>
                <div className="card-big-text">{playerInfo?.nickname || "?"}</div>
                <div className="card-signature">{playerInfo?.signature || ""}</div>
              </div>
              <div className="badges-container-outer" style={{ fontSize: 16 }}>
                {(playerInfo?.region || playerInfo?.level) && (
                  <div className="badges-container">
                    {playerInfo?.region && <RegionBadge region={playerInfo.region} />}
                    {playerInfo?.level && <ARBadge adventureRank={playerInfo.level} />}
                  </div>
                )}
                <div className="sh-share-uid">UID {uid}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------
// Rendering
// ------------------------------------------------------------------

// The clone is laid out as the page is on a desktop screen, whatever the
// device, so the image looks the same everywhere: the profile's content
// width (.content-wrapper's 1100px less .sh-inner's padding), in a window
// wider than every breakpoint of the page's styles (orientation: landscape)
const SHARE_CONTENT_WIDTH = 1080;
const SHARE_WINDOW_WIDTH = 1400;
const SHARE_WINDOW_HEIGHT = 900;
const MAX_SCALE = 2;
const MAX_CANVAS_SIDE = 16000; // px, browsers refuse larger canvases
const BACKGROUND_COLOR = "#2c3333";
const CORNER_RADIUS = 8; // px, as rendered (times the scale)
// difficulty-colored border inside the card's edge, px as rendered (times
// the scale); 0 = no border
const BORDER_WIDTH = 1;
// difficulty-colored backlight: px as rendered (times the scale). The image
// gets a transparent margin around the card for it, wide enough for the blur
const GLOW_BLUR = 12;
const GLOW_OPACITY = 0.5;
const GLOW_MARGIN = 20;

// same URL as StygianShareHeader's namecard, loaded with CORS
export const getShareNamecardURL = (namecardURL: string) => `${namecardURL}?share`;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

// Safari before 18 has no canvas filters
const supportsCanvasFilter = () =>
  typeof document.createElement("canvas").getContext("2d")?.filter === "string";

// the namecard covering the whole image, blurred and darkened. html2canvas
// ignores CSS filters, so the blur is drawn here: on a small canvas (cheap,
// and scaling it up smooths it further), or by the downscale alone
const paintNamecardBackground = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
) => {
  const withFilter = supportsCanvasFilter();
  const downscale = withFilter ? 8 : 40;
  const small = document.createElement("canvas");
  small.width = Math.max(1, Math.round(width / downscale));
  small.height = Math.max(1, Math.round(height / downscale));
  const smallCtx = small.getContext("2d");
  if (!smallCtx) return;

  const blur = Math.max(small.width, small.height) / 20;
  // cover-fit, overflowing by the blur so the edges don't fade out
  const bleed = withFilter ? 2 * blur : 0;
  const cover = Math.max(
    (small.width + 2 * bleed) / img.naturalWidth,
    (small.height + 2 * bleed) / img.naturalHeight,
  );
  const w = img.naturalWidth * cover;
  const h = img.naturalHeight * cover;
  if (withFilter) smallCtx.filter = `blur(${blur}px)`;
  smallCtx.drawImage(img, (small.width - w) / 2, (small.height - h) / 2, w, h);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(small, 0, 0, width, height);
  ctx.restore();

  // darkened enough for the page's see-through panels to stay readable,
  // a bit more further down
  const overlay = ctx.createLinearGradient(0, 0, 0, height);
  overlay.addColorStop(0, "rgba(44, 51, 51, 0.75)");
  overlay.addColorStop(1, "rgba(44, 51, 51, 0.95)");
  ctx.fillStyle = overlay;
  ctx.fillRect(0, 0, width, height);
};

// A canvas for html2canvas to render into, with fixes for its shadows:
// - Canvas shadows ignore the context's transform, and html2canvas scales
//   the context: blur stayed at its CSS size, too sharp in a scaled image,
//   and outer box-shadows (drawn from a shape 10000px off to the left, the
//   offset bringing back only the shadow) landed off the image. Blur and
//   those offsets are scaled here; html2canvas already scales text-shadow
//   offsets, told apart by size. (Inset box-shadow offsets stay unscaled)
// - It cuts the element out of a shadow with a "mask" path: a rectangle,
//   then the element's outline with its segments in reverse order, but each
//   corner curve still drawn forward, a zigzag that cuts out nothing on
//   rounded elements (the shadow covered them). That outline is replayed
//   here in its own order, and fills and clips are even-odd, which cuts out
//   any simple outline inside the rectangle. Its other paths are simple
//   shapes, the same with either rule.
// - It ignores CSS filters. drop-shadow() on images (the element icon on
//   character tiles, artifact set icons) is drawn here as a canvas shadow,
//   which follows the image's alpha the same way; see collectDropShadows.
// - That cut-out area is 0..canvas.width/height in page px, not around the
//   element: the canvas is grown (right and down, cropped later) to reach the
//   element's place on the page.
const MASK_OFFSET = 10000; // html2canvas's

// an <img> with a CSS drop-shadow(), found in html2canvas's clone
type ImageDropShadow = {
  src: string;
  width: number;
  height: number;
  color: string;
  x: number;
  y: number;
  blur: number;
};

// the first drop-shadow() of a computed filter, e.g.
// "drop-shadow(rgba(0, 0, 0, 0.8) 0px 0px 2px)"
const parseDropShadow = (filter: string) => {
  const name = "drop-shadow(";
  const start = filter.indexOf(name);
  if (start < 0) return null;
  let depth = 1;
  let end = start + name.length;
  for (; end < filter.length && depth > 0; end++) {
    if (filter[end] === "(") depth++;
    if (filter[end] === ")") depth--;
  }
  const inner = filter.slice(start + name.length, end - 1);
  const color = inner.match(/(rgba?|hsla?)\([^)]*\)|#[0-9a-f]+/i)?.[0] || "black";
  const lengths = (inner.replace(color, "").match(/-?[\d.]+px/g) || []).map(parseFloat);
  if (lengths.length < 2) return null;
  return { color, x: lengths[0], y: lengths[1], blur: lengths[2] || 0 };
};

// html2canvas draws images by source, so they are matched by source and
// size: an icon doesn't show up both with and without a filter at one size
const collectDropShadows = (root: HTMLElement): ImageDropShadow[] => {
  const view = root.ownerDocument.defaultView;
  if (!view) return [];
  return Array.from(root.querySelectorAll("img")).flatMap((img) => {
    const shadow = parseDropShadow(view.getComputedStyle(img).filter || "");
    if (!shadow) return [];
    const { width, height } = img.getBoundingClientRect();
    return [{ src: img.currentSrc || img.src, width, height, ...shadow }];
  });
};

const createShadowFixCanvas = (
  width: number,
  height: number,
  scale: number,
  dropShadows: ImageDropShadow[] = [],
) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(width * scale);
  canvas.height = Math.floor(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const proto = CanvasRenderingContext2D.prototype;
  const property = (name: "shadowBlur" | "shadowOffsetX" | "shadowOffsetY") => {
    const { get, set } = Object.getOwnPropertyDescriptor(proto, name) || {};
    return { get: get!, set: set! };
  };
  const blur = property("shadowBlur");
  const offsetX = property("shadowOffsetX");
  const offsetY = property("shadowOffsetY");
  if (!blur.get || !blur.set || !offsetX.set || !offsetY.set) return canvas;

  // set right after shadowOffsetX by html2canvas
  let isBoxShadowOffset = false;
  Object.defineProperties(ctx, {
    shadowBlur: {
      get: () => blur.get.call(ctx) / scale,
      set: (value: number) => blur.set.call(ctx, value * scale),
    },
    shadowOffsetX: {
      get: () => offsetX.get.call(ctx),
      set: (value: number) => {
        isBoxShadowOffset = value > MASK_OFFSET / 2;
        offsetX.set.call(ctx, isBoxShadowOffset ? value * scale : value);
      },
    },
    shadowOffsetY: {
      get: () => offsetY.get.call(ctx),
      set: (value: number) => offsetY.set.call(ctx, isBoxShadowOffset ? value * scale : value),
    },
  });

  // the overloads taking only a fill rule
  const fill = proto.fill as (fillRule?: CanvasFillRule) => void;
  const clip = proto.clip as (fillRule?: CanvasFillRule) => void;
  const { beginPath, moveTo, lineTo, bezierCurveTo, closePath } = proto;
  ctx.fill = function (this: CanvasRenderingContext2D, ...args: any[]) {
    return args.length ? fill.apply(this, args as any) : fill.call(this, "evenodd");
  };
  ctx.clip = function (this: CanvasRenderingContext2D, ...args: any[]) {
    return args.length ? clip.apply(this, args as any) : clip.call(this, "evenodd");
  };

  // mask paths: the rectangle (moveTo 0,0 then these corners), then the
  // outline, buffered as segments: a point, and maybe a curve from it
  type Segment = { point: [number, number]; curve?: number[] };
  const maskCorners = () => [
    [canvas.width, 0],
    [canvas.width, canvas.height],
    [0, canvas.height],
    [0, 0],
  ];
  let rectangleStep = -1; // corners of the rectangle drawn so far; -1: not a mask
  let outline: Segment[] | null = null;

  ctx.beginPath = function () {
    rectangleStep = -1;
    outline = null;
    beginPath.call(this);
  };
  ctx.moveTo = function (x: number, y: number) {
    if (rectangleStep === 4) {
      outline = [{ point: [x, y] }];
      rectangleStep = -1;
      return;
    }
    rectangleStep = x === 0 && y === 0 ? 0 : -1;
    moveTo.call(this, x, y);
  };
  ctx.lineTo = function (x: number, y: number) {
    if (outline) {
      outline.push({ point: [x, y] });
      return;
    }
    const corner = rectangleStep >= 0 && maskCorners()[rectangleStep];
    rectangleStep = corner && corner[0] === x && corner[1] === y ? rectangleStep + 1 : -1;
    lineTo.call(this, x, y);
  };
  ctx.bezierCurveTo = function (...args: number[]) {
    const last = outline?.[outline.length - 1];
    if (last) {
      last.curve = args;
      return;
    }
    bezierCurveTo.apply(this, args as Parameters<typeof bezierCurveTo>);
  };
  ctx.closePath = function () {
    if (outline) {
      outline.reverse().forEach(({ point, curve }, index) => {
        (index === 0 ? moveTo : lineTo).call(this, point[0], point[1]);
        if (curve) bezierCurveTo.apply(this, curve as Parameters<typeof bezierCurveTo>);
      });
      outline = null;
    }
    closePath.call(this);
  };

  const drawImage = proto.drawImage as (...args: any[]) => void;
  ctx.drawImage = function (this: CanvasRenderingContext2D, ...args: any[]) {
    // html2canvas: (image, sx, sy, sw, sh, dx, dy, dw, dh)
    const image = args[0] as HTMLImageElement;
    const shadow =
      args.length === 9 &&
      dropShadows.find(
        (s) =>
          s.src === image.src &&
          Math.abs(s.width - args[7]) < 1 &&
          Math.abs(s.height - args[8]) < 1,
      );
    if (!shadow) return drawImage.apply(this, args);
    this.save();
    // the native setters: these values aren't html2canvas's (see above)
    this.shadowColor = shadow.color;
    offsetX.set.call(this, shadow.x * scale);
    offsetY.set.call(this, shadow.y * scale);
    blur.set.call(this, shadow.blur * scale);
    drawImage.apply(this, args);
    this.restore();
  };
  return canvas;
};

// rounded rectangle path (ctx.roundRect is too new for some browsers)
const roundedRectPath = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) => {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
};

type ShareImageOptions = {
  namecardURL?: string | null;
  // the shown run's difficulty: backlight (and border, see BORDER_WIDTH);
  // none: neither, and no margin for the backlight
  difficultyColor?: string;
};

// renders `node` (the wrapper of StygianShareHeader + the tab's content)
// over the player's blurred namecard, with rounded corners and a backlight
export const renderStygianShareImage = async (
  node: HTMLElement,
  { namecardURL, difficultyColor }: ShareImageOptions = {},
) => {
  // set in onclone, from the clone's size
  let scale = MAX_SCALE;
  // the render's own size, without the room createShadowFixCanvas adds
  let captureSize: { width: number; height: number } | undefined;

  const options: Partial<Options> = {
    scale,
    backgroundColor: null, // the background is painted below it
    useCORS: true,
    // fixed, not the device's (see SHARE_CONTENT_WIDTH); the clone isn't
    // scrolled, so the live page's scroll position doesn't matter either
    windowWidth: SHARE_WINDOW_WIDTH,
    windowHeight: SHARE_WINDOW_HEIGHT,
    scrollX: 0,
    scrollY: 0,
    onclone: (cloneDocument, element) => {
      element.classList.add("sh-share-capture");
      element.style.width = `${SHARE_CONTENT_WIDTH}px`;

      // tables scroll sideways inside the page; the image shows them whole
      const tableOverflow = Math.max(
        0,
        ...Array.from(element.querySelectorAll<HTMLElement>(".sh-table-wrap")).map(
          (el) => el.scrollWidth - el.clientWidth,
        ),
      );
      if (tableOverflow > 0) {
        element.style.width = `${SHARE_CONTENT_WIDTH + tableOverflow}px`;
      }

      // html2canvas reads options.scale and options.canvas after onclone,
      // and sizes the render by the clone's bounds, as measured here
      const rect = element.getBoundingClientRect();
      scale = Math.min(
        MAX_SCALE,
        MAX_CANVAS_SIDE / Math.ceil(rect.width),
        MAX_CANVAS_SIDE / Math.ceil(rect.height),
      );
      options.scale = scale;
      captureSize = {
        width: Math.floor(Math.ceil(rect.width) * scale),
        height: Math.floor(Math.ceil(rect.height) * scale),
      };
      // grown to reach the element's place on the page, plus room for the
      // shadows at its edges (see createShadowFixCanvas)
      const view = cloneDocument.defaultView || window;
      const pageRight = rect.right + view.pageXOffset + 100;
      const pageBottom = rect.bottom + view.pageYOffset + 100;
      options.canvas = createShadowFixCanvas(
        Math.max(Math.ceil(rect.width), pageRight / scale),
        Math.max(Math.ceil(rect.height), pageBottom / scale),
        scale,
        collectDropShadows(element),
      );
    },
  };

  // no namecard (or one that won't load) leaves the plain background
  const namecardLoading = namecardURL
    ? loadImage(getShareNamecardURL(namecardURL)).catch(() => null)
    : Promise.resolve(null);

  const { default: html2canvas } = await import("html2canvas");

  // pseudo-element styles are read from the live page (see share.scss)
  node.classList.add("sh-share-rendering");
  let capture: HTMLCanvasElement;
  try {
    capture = await html2canvas(node, options);
  } finally {
    node.classList.remove("sh-share-rendering");
  }
  const namecard = await namecardLoading;

  const margin = difficultyColor ? GLOW_MARGIN * scale : 0;
  const { width, height } = captureSize || capture;
  const radius = CORNER_RADIUS * scale;

  const canvas = document.createElement("canvas");
  canvas.width = width + 2 * margin;
  canvas.height = height + 2 * margin;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas context");
  ctx.translate(margin, margin);

  // the card's shape with a shadow; the card covers the shape itself,
  // leaving the glow around it (globalAlpha fades the shadow too)
  if (difficultyColor) {
    ctx.save();
    roundedRectPath(ctx, 0, 0, width, height, radius);
    ctx.globalAlpha = GLOW_OPACITY;
    ctx.shadowColor = difficultyColor;
    ctx.shadowBlur = GLOW_BLUR * scale;
    ctx.fillStyle = BACKGROUND_COLOR;
    ctx.fill();
    ctx.restore();
  }

  // the card, transparent outside its rounded corners
  ctx.save();
  roundedRectPath(ctx, 0, 0, width, height, radius);
  ctx.clip();
  ctx.fillStyle = BACKGROUND_COLOR;
  ctx.fillRect(0, 0, width, height);
  if (namecard) paintNamecardBackground(ctx, namecard, width, height);
  ctx.drawImage(capture, 0, 0);
  ctx.restore();

  // inside the card's edge, over the capture's padding
  if (difficultyColor && BORDER_WIDTH > 0) {
    const borderWidth = BORDER_WIDTH * scale;
    const inset = borderWidth / 2;
    roundedRectPath(ctx, inset, inset, width - borderWidth, height - borderWidth, radius - inset);
    ctx.lineWidth = borderWidth;
    ctx.strokeStyle = difficultyColor;
    ctx.stroke();
  }

  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Empty image"))), "image/png"),
  );
};

// ------------------------------------------------------------------
// Modal
// ------------------------------------------------------------------

type StygianShareModalProps = {
  blob?: Blob; // undefined while rendering
  error?: string;
  fileName: string;
  onClose: () => void;
};

export const StygianShareModal: React.FC<StygianShareModalProps> = ({
  blob,
  error,
  fileName,
  onClose,
}) => {
  const imageURL = useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);

  useEffect(
    () => () => {
      if (imageURL) URL.revokeObjectURL(imageURL);
    },
    [imageURL],
  );

  const body = (() => {
    if (error) return <p className="sh-muted sh-empty">{error}</p>;
    if (!blob || !imageURL) return <p className="sh-muted sh-empty">Generating image...</p>;
    return (
      <>
        <ImageShareActions blob={blob} fileName={fileName} />
        <img className="sh-share-preview" alt="Stygian Onslaught" src={imageURL} />
        <div className="sh-muted sh-share-hint">
          You can also right click or long-tap the image to save or copy it
        </div>
      </>
    );
  })();

  return (
    <StygianModal title="Share" className="sh-share-modal" onClose={onClose}>
      {body}
    </StygianModal>
  );
};

import "./share.scss";

import { ARBadge, ImageShareActions, RegionBadge } from "../../components";
import React, { useEffect, useMemo } from "react";
import html2canvas, { Options } from "html2canvas";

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

const CAPTURE_PADDING = 15; // px, keep in sync with .sh-share-capture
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
  height: number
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
    (small.height + 2 * bleed) / img.naturalHeight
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

// html2canvas scales its canvas context, but canvas shadows ignore that
// transform: blur would stay at its CSS size, too sharp in a scaled image.
// This canvas's context scales shadowBlur itself. (Offsets are left alone:
// html2canvas already scales text-shadow ones, and scaling the box-shadow
// ones would bring back outer box-shadows, which it paints over rounded
// elements instead of around them)
const createBlurScaledCanvas = (width: number, height: number, scale: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(width * scale);
  canvas.height = Math.floor(height * scale);
  const ctx = canvas.getContext("2d");
  const blur = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, "shadowBlur");
  const { get, set } = blur || {};
  if (ctx && get && set) {
    Object.defineProperty(ctx, "shadowBlur", {
      get() {
        return get.call(this) / scale;
      },
      set(value: number) {
        set.call(this, value * scale);
      },
    });
  }
  return canvas;
};

// rounded rectangle path (ctx.roundRect is too new for some browsers)
const roundedRectPath = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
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
  { namecardURL, difficultyColor }: ShareImageOptions = {}
) => {
  // tables scroll sideways inside the page; the image shows them whole
  const tableOverflow = Math.max(
    0,
    ...Array.from(node.querySelectorAll<HTMLElement>(".sh-table-wrap")).map(
      (el) => el.scrollWidth - el.clientWidth
    )
  );
  const contentWidth = node.clientWidth + tableOverflow;
  const imageWidth = contentWidth + 2 * CAPTURE_PADDING;

  // header + scrolled-away table rows, roughly
  const estimatedHeight =
    node.scrollHeight +
    200 +
    Array.from(node.querySelectorAll<HTMLElement>(".sh-table-wrap")).reduce(
      (sum, el) => sum + el.scrollHeight - el.clientHeight,
      0
    );
  const scale = Math.min(
    2,
    MAX_CANVAS_SIDE / imageWidth,
    MAX_CANVAS_SIDE / estimatedHeight
  );

  const options: Partial<Options> = {
    scale,
    backgroundColor: null, // the background is painted below it
    useCORS: true,
    // a wider clone only when a table needs the room
    windowWidth: Math.max(window.innerWidth, imageWidth + 40),
    onclone: (_document, element) => {
      element.classList.add("sh-share-capture");
      element.style.width = `${contentWidth}px`;
      // html2canvas reads options.canvas after onclone, and sizes the render
      // by the clone's bounds, as measured here
      const { width, height } = element.getBoundingClientRect();
      options.canvas = createBlurScaledCanvas(Math.ceil(width), Math.ceil(height), scale);
    },
  };

  // no namecard (or one that won't load) leaves the plain background
  const namecardLoading = namecardURL
    ? loadImage(getShareNamecardURL(namecardURL)).catch(() => null)
    : Promise.resolve(null);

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
  const { width, height } = capture;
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
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Empty image"))),
      "image/png"
    )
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
    [imageURL]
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

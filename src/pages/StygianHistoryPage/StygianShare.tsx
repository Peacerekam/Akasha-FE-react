import "./share.scss";

import { ARBadge, ImageShareActions, RegionBadge } from "../../components";
import React, { useEffect, useMemo } from "react";
import html2canvas, { Options } from "html2canvas";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faUser } from "@fortawesome/free-solid-svg-icons";
import { StygianModal } from "./StygianHistoryParts";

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
    ? ({ backgroundImage: `url(${namecardURL}?share)` } as React.CSSProperties)
    : undefined;

  return (
    <div className="sh-share-header" translate="no">
      <div className="sh-share-namecard" style={style} />
      <div className="sh-share-player">
        <div className="sh-share-pfp">
          {pfp ? <img alt="" src={pfp} /> : <FontAwesomeIcon icon={faUser} />}
        </div>
        <div className="sh-share-names">
          <div className="sh-share-nickname">{playerInfo?.nickname || "?"}</div>
          {playerInfo?.signature && (
            <div className="sh-share-signature">{playerInfo.signature}</div>
          )}
        </div>
      </div>
      <div className="sh-share-meta">
        <div className="sh-share-badges">
          {playerInfo?.region && <RegionBadge region={playerInfo.region} />}
          {playerInfo?.level && <ARBadge adventureRank={playerInfo.level} />}
        </div>
        <div className="sh-share-uid">UID {uid}</div>
        <div className="sh-share-site">akasha.cv</div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------
// Rendering
// ------------------------------------------------------------------

const CAPTURE_PADDING = 15; // px, keep in sync with .sh-share-capture
const MAX_CANVAS_SIDE = 16000; // px, browsers refuse larger canvases

// renders `node` (the wrapper of StygianShareHeader + the tab's content)
export const renderStygianShareImage = async (node: HTMLElement) => {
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
    backgroundColor: "#2c3333",
    useCORS: true,
    // a wider clone only when a table needs the room
    windowWidth: Math.max(window.innerWidth, imageWidth + 40),
    onclone: (_document, element) => {
      element.classList.add("sh-share-capture");
      element.style.width = `${contentWidth}px`;
    },
  };

  const canvas = await html2canvas(node, options);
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

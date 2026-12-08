import "./style.scss";

import { faCopy, faDownload } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useState } from "react";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

type CopyState = "idle" | "copied" | "error";

const canCopyImage =
  typeof window !== "undefined" &&
  typeof (window as any).ClipboardItem !== "undefined" &&
  !!navigator.clipboard?.write;

type ImageShareActionsProps = {
  blob: Blob;
  fileName: string; // of the downloaded file
};

// "Copy image" (where the browser supports it) and "Download" buttons for a
// generated image
export const ImageShareActions: React.FC<ImageShareActionsProps> = ({ blob, fileName }) => {
  const [copyState, setCopyState] = useState<CopyState>("idle");

  useEffect(() => setCopyState("idle"), [blob]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      setCopyState("copied");
    } catch (err) {
      console.log(err);
      setCopyState("error");
    }
  };

  const handleDownload = () => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = fileName;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const copyLabel =
    copyState === "copied" ? "Copied!" : copyState === "error" ? "Copy failed" : "Copy image";

  return (
    <div className="image-share-actions">
      {canCopyImage && (
        <button onClick={handleCopy}>
          <FontAwesomeIcon icon={faCopy} /> {copyLabel}
        </button>
      )}
      <button onClick={handleDownload}>
        <FontAwesomeIcon icon={faDownload} /> Download
      </button>
    </div>
  );
};

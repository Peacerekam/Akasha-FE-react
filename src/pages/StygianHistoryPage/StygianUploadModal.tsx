import React, { useEffect, useRef, useState } from "react";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Link } from "react-router-dom";
import { StygianModal } from "./StygianHistoryParts";
import { cssJoin } from "../../utils/helpers";
import { faFileArrowUp } from "@fortawesome/free-solid-svg-icons";

// placeholder until the fork has a public release
const IRMINSUL_DOWNLOAD_URL = "https://github.com/Peacerekam/irminsul/releases";

export type UploadStatus = {
  type: "pending" | "success" | "error";
  message: string;
};

type StygianUploadModalProps = {
  status?: UploadStatus;
  // links the success message to /stygian/u/:uid, for uploads from other pages
  linkedUid?: string;
  onUpload: (file: File) => void;
  onClose: () => void;
};

export const StygianUploadModal: React.FC<StygianUploadModalProps> = ({
  status,
  linkedUid,
  onUpload,
  onClose,
}) => {
  const [isDraggedOver, setIsDraggedOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  const isUploading = status?.type === "pending";

  // a file dropped next to the drop zone would be opened by the browser,
  // replacing the page
  useEffect(() => {
    const ignoreDrop = (event: DragEvent) => {
      if (event.defaultPrevented) return; // over the drop zone
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "none";
    };
    window.addEventListener("dragover", ignoreDrop);
    window.addEventListener("drop", ignoreDrop);
    return () => {
      window.removeEventListener("dragover", ignoreDrop);
      window.removeEventListener("drop", ignoreDrop);
    };
  }, []);

  // on small screens it is below the visible part of the modal
  useEffect(() => {
    if (status) statusRef.current?.scrollIntoView({ block: "nearest" });
  }, [status]);

  const handleDragOver = (event: React.DragEvent) => {
    if (isUploading || !event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setIsDraggedOver(true);
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDraggedOver(false);
    const file = event.dataTransfer.files[0];
    if (file && !isUploading) onUpload(file);
  };

  const handleSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onUpload(file);
    event.target.value = ""; // so that the same file can be picked again
  };

  return (
    <StygianModal
      title="Upload Stygian Onslaught history"
      className="sh-upload-modal"
      onClose={onClose}
    >
      <p>
        Irminsul is a third-party PC program that reads your account data from the network traffic
        between Genshin Impact and its servers. Akasha needs a modified version of it, which can
        also export your Stygian Onslaught history.
      </p>
      <p>
        <a href={IRMINSUL_DOWNLOAD_URL} target="_blank" rel="noreferrer">
          Download Irminsul with Stygian Onslaught export
        </a>
      </p>
      <ol>
        <li>Start the capture in Irminsul before launching the game.</li>
        <li>In game, open Battle Records Review in Stygian Onslaught.</li>
        <li>In Irminsul, save the Stygian Onslaught export to a file and upload it below.</li>
      </ol>
      <div className="sh-build-note">
        <strong>Use it at your own risk.</strong> Network (packet) scanners are third-party software
        and a gray area under HoYoverse&apos;s Terms of Service. There are no known reports of
        anyone being suspended for using Irminsul, but the chance is never truly 0%.
      </div>
      <button
        type="button"
        className={cssJoin(["sh-dropzone", isDraggedOver ? "dragged-over" : ""])}
        aria-disabled={isUploading}
        onClick={() => !isUploading && fileInput.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={() => setIsDraggedOver(false)}
        onDrop={handleDrop}
      >
        <FontAwesomeIcon icon={faFileArrowUp} size="2x" />
        <span>Drop your .json export here or click to choose a file</span>
      </button>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={handleSelect}
      />
      <div
        ref={statusRef}
        className={cssJoin(["sh-dropzone-status", status?.type || ""])}
        role="status"
      >
        {status?.message}
        {status?.type === "success" && linkedUid && (
          <>
            {" "}
            <Link to={`/stygian/u/${linkedUid}`}>View your Stygian history</Link>
          </>
        )}
      </div>
    </StygianModal>
  );
};

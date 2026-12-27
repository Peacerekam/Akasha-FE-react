import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  applyModalBodyStyle,
  getRelativeCoords,
  getSessionIdFromCookie,
} from "../../utils/helpers";

import { UploadStatus } from "./StygianUploadModal";
import axios from "axios";

// State of StygianUploadModal and the upload itself. onUploaded refreshes the
// page's data, the success message shows up once it is done
export const useStygianUpload = (uid: string | undefined, onUploaded: () => Promise<unknown>) => {
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>();
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  // the shown UID, for uploads that finish after switching to another profile
  const shownUid = useRef<string>();
  useEffect(() => {
    shownUid.current = uid;
    setUploadStatus(undefined);
    setIsUploadOpen(false);
    return () => {
      shownUid.current = undefined;
    };
  }, [uid]);

  const openUploadModal = useCallback((event: React.MouseEvent<HTMLElement>) => {
    // the result of the previous upload, one still running stays
    setUploadStatus((prev) => (prev?.type === "pending" ? prev : undefined));
    setIsUploadOpen(true);
    applyModalBodyStyle(getRelativeCoords(event));
  }, []);

  const closeUploadModal = useCallback(() => setIsUploadOpen(false), []);

  const handleUpload = async (file: File) => {
    if (!uid) return;

    // dropped files can be of any type
    if (!file.name.toLowerCase().endsWith(".json")) {
      setUploadStatus({ type: "error", message: "Only .json files exported by Irminsul work." });
      return;
    }

    setUploadStatus({ type: "pending", message: "Uploading..." });

    const formData = new FormData();
    formData.append("file", file);

    try {
      const url = `/api/stygianHistory/upload/${encodeURIComponent(uid)}`;
      const response = await axios.post(url, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
          Authorization: `Bearer ${getSessionIdFromCookie()}`,
        },
      });

      if (shownUid.current !== uid) return;

      const { data, error } = response.data;
      if (error) {
        setUploadStatus({ type: "error", message: error });
      } else {
        const { insert = 0, replace = 0, merge = 0, keep = 0 } = data?.runs || {};
        const counts = [
          `${insert} new`,
          `${replace} replaced`,
          `${merge} merged`,
          `${keep} unchanged`,
        ].join(", ");
        const isRefreshed = await onUploaded().then(
          () => true,
          () => false,
        );
        if (shownUid.current !== uid) return;
        setUploadStatus({
          type: "success",
          message: `${data?.isNewUpload ? "Uploaded" : "Already uploaded before"}: ${counts} runs${
            data?.verified ? "" : " (unsigned export)"
          }.${isRefreshed ? "" : " Could not load them, reload the page to see the changes."}`,
        });
      }
    } catch (err: any) {
      if (shownUid.current !== uid) return;
      const tooLarge = err?.response?.status === 400;
      setUploadStatus({
        type: "error",
        message: tooLarge ? "The file is too large (max 10 MB)." : "Upload failed.",
      });
    }
  };

  return { uploadStatus, isUploadOpen, openUploadModal, closeUploadModal, handleUpload };
};

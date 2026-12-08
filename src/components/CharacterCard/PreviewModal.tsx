import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { ImageShareActions } from "../ImageShareActions";
import { createPortal } from "react-dom";
import { faX } from "@fortawesome/free-solid-svg-icons";
import { revertModalBodyStyle } from "../../utils/helpers";

type PreviewModalProps = {
  isOpen: boolean;
  toggleModal: (event: React.MouseEvent<HTMLElement>) => void;
  blob?: Blob;
  dataURL?: string;
  fileName?: string; // of the downloaded file
};

export const PreviewModal: React.FC<PreviewModalProps> = ({
  isOpen,
  toggleModal,
  blob,
  dataURL,
  fileName = "card.png",
}) => {
  if (!isOpen) return null;

  const handleCloseModal = (
    event: React.MouseEvent<HTMLElement>,
    allowChildren = false
  ) => {
    if (!allowChildren && event.target !== event.currentTarget) return;
    toggleModal(event);
    revertModalBodyStyle();
  };

  const imageData = blob ? URL.createObjectURL(blob) : dataURL || "";

  // portal: the card sits inside the builds table, whose stacking context
  // would keep the modal under elements outside it (e.g. the user card's
  // .fav-btn) despite its z-index
  return createPortal(
    <div
      className="modal-wrapper card-preview-modal"
      onClick={handleCloseModal}
    >
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title">Character showcase card preview</span>
          <button
            className="close-btn"
            onClick={(event) => handleCloseModal(event, true)}
          >
            <FontAwesomeIcon className="filter-icon" icon={faX} size="1x" />
          </button>
        </div>
        <div className="modal-content">
          {blob && <ImageShareActions blob={blob} fileName={fileName} />}
          <img alt="card" src={imageData} />
          <div className="card-explaination">
            {blob
              ? "You can also right click or long-tap the image to save or copy it"
              : "Please right click or long-tap the image to save it"}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

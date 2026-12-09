import React from "react";

// The wrapper element (.modal-wrapper) of the modal a component is rendered
// in, null outside of one. A modal opened from inside another one portals into
// it, next to the parent's .modal: in the parent wrapper's stacking context it
// is always on top, whatever the DOM order of portals in <body> (the outer
// modal is often portaled there too, with the same z-index).
export const ModalHostContext = React.createContext<HTMLElement | null>(null);

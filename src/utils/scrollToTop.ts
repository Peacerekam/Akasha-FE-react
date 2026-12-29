import React from "react";

// onClick of a link that opens its page scrolled to the top. Not for clicks that
// open it in a new tab or window: this page stays as it is then
export const scrollToTopOnClick = (event: React.MouseEvent) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  window.scrollTo(0, 0);
};

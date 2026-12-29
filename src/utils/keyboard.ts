import React from "react";

// onKeyDown of a clickable element that can't be a <button> (table rows, list
// rows with block content): Enter and Space click it, like a button. The
// element also needs tabIndex={0}.
export const clickOnEnterOrSpace = (event: React.KeyboardEvent<HTMLElement>) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  // keys pressed in a link or button inside of the element belong to those
  if (event.target !== event.currentTarget) return;
  event.preventDefault(); // Space scrolls the page
  if (!event.repeat) event.currentTarget.click();
};

const FOCUSABLE =
  "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])";

// keydown handler of a modal: Tab and Shift+Tab go around inside of it
export const keepTabInside = (event: KeyboardEvent, container: HTMLElement) => {
  if (event.key !== "Tab") return;

  const focusable = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) => element.getClientRects().length > 0,
  );
  const active = document.activeElement;
  const first = focusable[0] ?? container;
  const last = focusable[focusable.length - 1] ?? container;
  const isOutside = !container.contains(active);

  if (event.shiftKey ? isOutside || active === first || active === container : active === last) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  } else if (isOutside) {
    event.preventDefault();
    first.focus();
  }
};

const getFilledCells = (row: Element) =>
  Array.from((row as HTMLTableRowElement).cells).filter((cell) =>
    cell.classList.contains("filled"),
  );

// onKeyDown of a table with role="grid" and clickable td.filled cells: arrow keys
// move between those, skipping the empty ones. Only one cell needs tabIndex={0},
// the rest have -1, so Tab doesn't stop at every cell. In cells that are links, that
// goes on the <a> inside.
export const moveBetweenCells = (event: React.KeyboardEvent<HTMLTableElement>) => {
  const cell = (event.target as HTMLElement).closest<HTMLTableCellElement>("td.filled");
  const row = cell?.parentElement;
  if (!cell || !row || event.ctrlKey || event.altKey || event.metaKey) return;

  let next: HTMLTableCellElement | undefined;

  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    const cells = getFilledCells(row);
    next = cells[cells.indexOf(cell) + (event.key === "ArrowRight" ? 1 : -1)];
  } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    const sibling = event.key === "ArrowDown" ? "nextElementSibling" : "previousElementSibling";
    let nextRow = row[sibling];
    while (nextRow && !getFilledCells(nextRow).length) nextRow = nextRow[sibling];
    // the closest column, so that every row can be reached
    const distance = (other: HTMLTableCellElement) => Math.abs(other.cellIndex - cell.cellIndex);
    next = nextRow
      ? getFilledCells(nextRow).reduce((a, b) => (distance(b) < distance(a) ? b : a))
      : undefined;
  } else {
    return;
  }

  event.preventDefault(); // arrow keys scroll the table
  (next?.querySelector<HTMLElement>("a[href]") ?? next)?.focus();
};

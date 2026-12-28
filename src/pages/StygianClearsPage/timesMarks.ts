// The user's own times in TimesChart: a vertical line each, with the profile picture and
// the name on top of it

import { Chart, ChartType, Plugin } from "chart.js";

export type TimesMark = {
  position: number; // seconds, at most the end of the chart
  label: string;
  color: string;
  picture?: string; // url of the profile picture
};

type MarksOptions = { marks: TimesMark[] };

declare module "chart.js" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface PluginOptionsByType<TType extends ChartType> {
    timesMarks?: MarksOptions;
  }
}

export const MARK_ROW_HEIGHT = 48; // same as in style.scss (--mark-rows)

const FONT = "600 12px sans-serif";
const PICTURE_SIZE = 28;
const LABEL_GAP = 12;
const MAX_LINE_OFFSET = 8; // how far next to its label a line can be

type Label = { x: number; width: number }; // x of its line
type PlacedLabel = { start: number; row: number }; // row 0 is the top one

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

// Labels that would overlap move apart as a group, as evenly as possible around their lines.
// null when a label would end up too far from its line
const placeSideBySide = (labels: Label[], left: number, right: number): PlacedLabel[] | null => {
  type Group = { labels: Label[]; width: number; start: number };
  const toGroup = (members: Label[]): Group => {
    // where the group can start so that every line is at its label
    let min = -Infinity;
    let max = Infinity;
    let offset = 0;
    for (const { x, width } of members) {
      min = Math.max(min, x - offset - width);
      max = Math.min(max, x - offset);
      offset += width + LABEL_GAP;
    }
    const width = offset - LABEL_GAP;
    return { labels: members, width, start: clamp((min + max) / 2, left, right - width) };
  };

  const groups: Group[] = [];
  for (const label of labels) {
    let group = toGroup([label]);
    let previous = groups[groups.length - 1];
    while (previous && previous.start + previous.width + LABEL_GAP > group.start) {
      groups.pop();
      group = toGroup([...previous.labels, ...group.labels]);
      previous = groups[groups.length - 1];
    }
    groups.push(group);
  }

  const placed: PlacedLabel[] = [];
  for (const group of groups) {
    let { start } = group;
    if (group.labels.length > 1 && group.width > right - left) return null;
    for (const { x, width } of group.labels) {
      if (x < start - MAX_LINE_OFFSET || x > start + width + MAX_LINE_OFFSET) return null;
      placed.push({ start, row: 0 });
      start += width + LABEL_GAP;
    }
  }
  return placed;
};

// each on its line, those that would overlap below each other
const placeStacked = (labels: Label[], left: number, right: number): PlacedLabel[] => {
  const rowEnds: number[] = [];
  return labels.map(({ x, width }) => {
    const start = Math.max(left, Math.min(right - width, x - width / 2));
    const free = rowEnds.findIndex((end) => end + LABEL_GAP <= start);
    const row = free === -1 ? rowEnds.length : free;
    rowEnds[row] = start + width;
    return { start, row };
  });
};

// labels are sorted by x
export const placeLabels = (labels: Label[], left: number, right: number) =>
  placeSideBySide(labels, left, right) ?? placeStacked(labels, left, right);

const drawPicture = (
  ctx: CanvasRenderingContext2D,
  picture: HTMLImageElement,
  color: string,
  center: number,
  top: number,
) => {
  const radius = PICTURE_SIZE / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(center, top + radius, radius, 0, 2 * Math.PI);
  ctx.fillStyle = "#395b64"; // the pictures are see-through, same as behind the characters
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(picture, center - radius, top, PICTURE_SIZE, PICTURE_SIZE);
  ctx.restore();
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.restore();
};

// The marks are in the options of the chart (plugins.timesMarks), so that it can stay when they
// change. onRows gets the number of rows the labels take, the chart needs that much room on top
export const getMarksPlugin = (onRows: (rows: number) => void): Plugin<"bar", MarksOptions> => {
  const pictures = new Map<string, HTMLImageElement>();
  let labels: (TimesMark & Label & PlacedLabel)[] = [];
  let rows = 0;

  return {
    id: "timesMarks",
    beforeUpdate: (chart, _, { marks }) => {
      for (const { picture } of marks) {
        if (!picture || pictures.has(picture)) continue;
        const image = new Image();
        // the chart may be gone by then
        image.onload = () => Chart.getChart(chart.canvas) === chart && chart.draw();
        image.src = picture;
        pictures.set(picture, image);
      }
    },
    afterLayout: ({ ctx, chartArea: { left, right }, scales }, _, { marks }) => {
      const sorted = [...marks].sort((a, b) => a.position - b.position);
      ctx.save();
      ctx.font = FONT;
      const measured = sorted.map((mark) => ({
        ...mark,
        x: scales.x.getPixelForValue(mark.position),
        width: Math.max(PICTURE_SIZE, ctx.measureText(mark.label).width),
      }));
      ctx.restore();
      const placed = placeLabels(measured, left, right);
      labels = measured.map((label, i) => ({ ...label, ...placed[i] }));
      rows = Math.max(0, ...placed.map(({ row }) => row + 1));
      onRows(rows);
    },
    afterDatasetsDraw: ({ ctx, chartArea: { top, bottom } }) => {
      const getTop = (row: number) => top - MARK_ROW_HEIGHT * (rows - row);
      ctx.save();
      for (const { x, row, color } of labels) {
        // not through the stacked labels below its own
        const crossed = labels.filter(({ start, width }) => x > start - 3 && x < start + width + 3);
        const lineTop =
          getTop(Math.max(row, ...crossed.map((label) => label.row))) + MARK_ROW_HEIGHT;
        ctx.fillStyle = "rgba(0, 0, 0, 0.6)"; // an edge, the bars can be as light as the line
        ctx.fillRect(x - 2, lineTop, 4, bottom - lineTop);
        ctx.fillStyle = color;
        ctx.fillRect(x - 1, lineTop, 2, bottom - lineTop);
      }
      ctx.font = FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const { label, color, picture, start, width, row } of labels) {
        const labelTop = getTop(row);
        const center = start + width / 2;
        const image = picture ? pictures.get(picture) : undefined;
        // only the text without a picture, or until it has loaded
        if (image?.naturalWidth) drawPicture(ctx, image, color, center, labelTop + 1);
        ctx.fillStyle = color;
        ctx.fillText(label, center, labelTop + PICTURE_SIZE + 11);
      }
      ctx.restore();
    },
  };
};

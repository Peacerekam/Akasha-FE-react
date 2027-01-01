// The user's own times in TimesChart: a vertical line each, with the profile picture and
// the name on top of it. The labels are always in one row, the chart doesn't get higher with them

import { Chart, ChartType, Plugin } from "chart.js";

export type TimesMark = {
  position: number; // seconds, at most the end of the chart
  label: string;
  shortLabel: string; // where the label doesn't fit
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

export const MARKS_HEIGHT = 56; // of the labels and the start of their lines

const FONT = "600 12px sans-serif";
const PICTURE_SIZE = 28;
const LABEL_GAP = 12;
const SHORT_LABEL_GAP = 6;
const LINE_TOP = 47; // below the text
const LINE_INSET = 8; // from the sides of the label
const MAX_LINE_OFFSET = 80; // how far next to a label that isn't short its line can be

type Label = { x: number; width: number; shortWidth: number }; // x of its line
type PlacedLabel = { start: number; width: number; isShort: boolean };
type Group = { labels: (Label & PlacedLabel)[]; width: number; start: number };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const toGroup = (labels: Group["labels"], left: number, right: number): Group => {
  // where the group can start so that every line is at its label
  let min = -Infinity;
  let max = Infinity;
  let width = 0;
  const placed = labels.map((label, i) => {
    if (i) width += label.isShort && labels[i - 1].isShort ? SHORT_LABEL_GAP : LABEL_GAP;
    min = Math.max(min, label.x - width - label.width);
    max = Math.min(max, label.x - width);
    const offset = width;
    width += label.width;
    return { ...label, start: offset };
  });
  const start = clamp((min + max) / 2, left, Math.max(left, right - width));
  return { labels: placed.map((l) => ({ ...l, start: start + l.start })), width, start };
};

// Labels that would overlap move apart as a group, as evenly as possible around their lines
const toGroups = (labels: Group["labels"], left: number, right: number): Group[] => {
  const groups: Group[] = [];
  for (const label of labels) {
    let group = toGroup([label], left, right);
    let previous = groups[groups.length - 1];
    while (previous && previous.start + previous.width + LABEL_GAP > group.start) {
      groups.pop();
      group = toGroup([...previous.labels, ...group.labels], left, right);
      previous = groups[groups.length - 1];
    }
    groups.push(group);
  }
  return groups;
};

// Labels are sorted by x. The groups that are too wide, or too far from their lines, get the
// short labels
export const placeLabels = (labels: Label[], left: number, right: number): PlacedLabel[] => {
  let placed = labels.map((label) => ({ ...label, start: 0, isShort: false }));
  for (;;) {
    const groups = toGroups(placed, left, right);
    const isCrowded = (group: Group) =>
      group.labels.some(({ isShort }) => !isShort) &&
      (group.width > right - left ||
        group.labels.some(
          ({ x, start, width }) =>
            x < start - MAX_LINE_OFFSET || x > start + width + MAX_LINE_OFFSET,
        ));
    placed = groups.flatMap((group) =>
      isCrowded(group)
        ? group.labels.map((label) => ({ ...label, width: label.shortWidth, isShort: true }))
        : group.labels,
    );
    if (!groups.some(isCrowded)) return placed;
  }
};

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
// change
export const getMarksPlugin = (): Plugin<"bar", MarksOptions> => {
  const pictures = new Map<string, HTMLImageElement>();
  let labels: (TimesMark & Label & PlacedLabel)[] = [];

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
      const getWidth = (text: string) => Math.max(PICTURE_SIZE, ctx.measureText(text).width);
      const measured = sorted.map((mark) => ({
        ...mark,
        x: scales.x.getPixelForValue(mark.position),
        width: getWidth(mark.label),
        shortWidth: getWidth(mark.shortLabel),
      }));
      ctx.restore();
      const placed = placeLabels(measured, left, right);
      labels = measured.map((label, i) => ({ ...label, ...placed[i] }));
    },
    afterDatasetsDraw: ({ ctx, chartArea: { top, bottom } }) => {
      const labelTop = top - MARKS_HEIGHT;
      ctx.save();
      ctx.lineJoin = "round";
      for (const { x, start, width, color } of labels) {
        // from the label to its time, they can be apart
        ctx.beginPath();
        ctx.moveTo(clamp(x, start + LINE_INSET, start + width - LINE_INSET), labelTop + LINE_TOP);
        ctx.lineTo(x, top);
        ctx.lineTo(x, bottom);
        ctx.strokeStyle = "rgba(0, 0, 0, 0.6)"; // an edge, the bars can be as light as the line
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.font = FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const { label, shortLabel, isShort, color, picture, start, width } of labels) {
        const center = start + width / 2;
        const image = picture ? pictures.get(picture) : undefined;
        // only the text without a picture, or until it has loaded
        if (image?.naturalWidth) drawPicture(ctx, image, color, center, labelTop + 1);
        ctx.fillStyle = color;
        ctx.fillText(isShort ? shortLabel : label, center, labelTop + PICTURE_SIZE + 11);
      }
      ctx.restore();
    },
  };
};

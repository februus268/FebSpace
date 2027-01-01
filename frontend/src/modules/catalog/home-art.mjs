// Last width is the original WebP. The build only generates smaller sizes.
export const homeArt = [
  { width: 552, height: 781 },
  { width: 741, height: 494 },
  { width: 552, height: 781 },
  { width: 741, height: 494 },
];

export function variants(index) {
  return [192, 288, 360, 480, 640]
    .filter(width => width < homeArt[index].width)
    .map(width => ({ width, src: `/art/responsive/home${index}-${width}.webp` }));
}

// Reuse the same portrait files in the hero and the category grid, even on high-DPI displays.
const paperSizes = "(min-width: 1320px) 274px, (min-width: 1024px) calc(23vw - 28px), (min-width: 640px) calc(34.2vw - 25px), min(240px, calc(58vw - 47px))";
const categorySizes = "auto, (min-width: 1024px) min(26vw, 320px), 46vw";

export function artProps(index) {
  const { width, height } = homeArt[index];
  const src = `/art/home${index}.webp`;
  const srcSet = [...variants(index), { src, width }]
    .map(image => `${image.src} ${image.width}w`).join(", ");
  return { width, height, sizes: width < height ? paperSizes : categorySizes, srcSet, src };
}

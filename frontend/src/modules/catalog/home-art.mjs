// Last width is the original WebP. The build only generates smaller sizes.
export const homeArt = [
  { width: 552, height: 781 },
  { width: 741, height: 494 },
  { width: 552, height: 781 },
  { width: 741, height: 494 },
];

export function variants(index) {
  return [192, 288, 360, 480, 600]
    .filter(width => width < homeArt[index].width)
    .map(width => ({ width, src: `/art/responsive/home${index}-${width}.webp` }));
}

export function artProps(index) {
  const { width, height } = homeArt[index];
  const src = `/art/home${index}.webp`;
  const srcSet = [...variants(index), { src, width }]
    .map(image => `${image.src} ${image.width}w`).join(", ");
  return { width, height, srcSet, src };
}

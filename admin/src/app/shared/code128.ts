/** Widths of bar, space, bar, space, bar, space for each value of Code 128. */
const PATTERNS = (
  '212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231' +
  '113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211' +
  '212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131' +
  '113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111' +
  '314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211' +
  '241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141' +
  '214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214' +
  '211232'
).match(/.{6}/g)!;
const STOP = '2331112';
const TO_B = 100;
const START_B = 104;
const START_C = 105;

/**
 * The bars of a Code 128 barcode as [start, width], and how wide it is as a whole. Numbers take
 * half the room, because two digits share one sign.
 */
export function code128(text: string): { bars: [number, number][]; width: number } {
  const values = /^\d{2,}$/.test(text) ? digits(text) : [START_B, ...letters(text)];
  const check = values.reduce((sum, value, i) => sum + value * Math.max(1, i), 0) % 103;
  const widths = [...values, check].map(x => PATTERNS[x]).join('') + STOP;

  const bars: [number, number][] = [];
  let at = 0;
  [...widths].forEach((width, i) => {
    if (i % 2 === 0) bars.push([at, +width]);
    at += +width;
  });
  return { bars, width: at };
}

function digits(text: string) {
  const pairs = (text.match(/\d\d/g) ?? []).map(Number);
  return [START_C, ...pairs, ...(text.length % 2 ? [TO_B, ...letters(text.slice(-1))] : [])];
}

function letters(text: string) {
  if (/[^ -~]/.test(text)) throw new Error('Only plain letters, digits and signs fit a barcode');
  return [...text].map(x => x.charCodeAt(0) - 32);
}

/** One path for all bars, one unit high. */
export function barcode(text: string) {
  const { bars, width } = code128(text);
  return { width, path: bars.map(([x, w]) => `M${x} 0h${w}v1h-${w}z`).join('') };
}

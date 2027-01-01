/** `TS-RED-M_2.jpg` is the second picture of TS-RED-M, unless there is a product TS-RED-M_2. */
export function skusOf(file: string): string[] {
  const name = file.replace(/\.[^.]*$/, '').trim();
  const short = name.replace(/(?:[ _]\d{1,2}|\s*\(\d{1,2}\))$/, '').trim();
  return [...new Set([name, short])].filter(x => x);
}

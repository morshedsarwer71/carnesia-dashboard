/** Reads the first sheet of an .xlsx file, or a .csv file, as rows of texts. */
export async function readSheet(file: File): Promise<string[][]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  return isZip ? readXlsx(bytes) : readCsv(new TextDecoder().decode(bytes));
}

export function readCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const clean = text.replace(/^\uFEFF/, '');
  const head = clean.slice(0, clean.search(/\r|\n|$/));
  const comma = !head.includes(',') && head.includes(';') ? ';' : ',';
  for (let i = 0; i < clean.length; i++) {
    const letter = clean[i];
    if (quoted) {
      if (letter !== '"') cell += letter;
      else if (clean[i + 1] === '"') cell += clean[i++];
      else quoted = false;
    } else if (letter === '"') quoted = true;
    else if (letter === comma) {
      row.push(cell);
      cell = '';
    } else if (letter === '\n' || letter === '\r') {
      if (letter === '\r' && clean[i + 1] === '\n') i++;
      rows.push([...row, cell]);
      row = [];
      cell = '';
    } else cell += letter;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}

async function readXlsx(bytes: Uint8Array): Promise<string[][]> {
  const files = filesOf(bytes);
  const xml = async (name: string) => {
    const file = files.get(name);
    return file && new DOMParser().parseFromString(await unpack(bytes, file), 'application/xml');
  };
  const all = (from: Document | Element, name: string) => [
    ...from.getElementsByTagNameNS('*', name),
  ];
  const textOf = (from: Element) =>
    all(from, 't')
      .filter(x => x.parentElement?.localName !== 'rPh')
      .map(x => x.textContent)
      .join('');

  const shared = await xml('xl/sharedStrings.xml');
  const texts = shared ? all(shared, 'si').map(textOf) : [];
  // The sheet that stands first need not be the one named sheet1.
  const book = await xml('xl/workbook.xml');
  const links = await xml('xl/_rels/workbook.xml.rels');
  const first = book && all(book, 'sheet')[0];
  const id = first && [...first.attributes].find(x => x.localName === 'id' && x.prefix)?.value;
  const target = links && all(links, 'Relationship').find(x => x.getAttribute('Id') === id);
  const path = target?.getAttribute('Target')?.replace(/^\/?(xl\/)?/, 'xl/');
  const sheet = await xml(path ?? 'xl/worksheets/sheet1.xml');
  if (!sheet) throw new Error('The file has no sheet');

  const rows: string[][] = [];
  for (const row of all(sheet, 'row')) {
    const cells: string[] = [];
    for (const cell of all(row, 'c')) {
      const column = columnOf(cell.getAttribute('r')) ?? cells.length;
      const value = all(cell, 'v')[0]?.textContent ?? '';
      const type = cell.getAttribute('t');
      cells[column] = type === 's' ? texts[+value] : type === 'inlineStr' ? textOf(cell) : value;
    }
    rows[(Number(row.getAttribute('r')) || rows.length + 1) - 1] = Array.from(cells, x => x ?? '');
  }
  return Array.from(rows, x => x ?? []);
}

/** Counted from 0: `B7` is 1. */
function columnOf(address: string | null): number | null {
  const letters = address?.match(/^[A-Z]+/)?.[0];
  return letters ? [...letters].reduce((sum, x) => sum * 26 + x.charCodeAt(0) - 64, 0) - 1 : null;
}

interface Packed {
  start: number;
  size: number;
  isPacked: boolean;
}

/** The list at the end of a zip file. */
function filesOf(bytes: Uint8Array): Map<string, Packed> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('The file is damaged');
  const files = new Map<string, Packed>();
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0; left--) {
    const nameSize = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameSize));
    const local = view.getUint32(at + 42, true);
    files.set(name, {
      start: local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true),
      size: view.getUint32(at + 20, true),
      isPacked: view.getUint16(at + 10, true) !== 0,
    });
    at += 46 + nameSize + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return files;
}

async function unpack(bytes: Uint8Array, { start, size, isPacked }: Packed): Promise<string> {
  const part = bytes.slice(start, start + size);
  if (!isPacked) return new TextDecoder().decode(part);
  const stream = new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

/** Excel takes a text that begins so for a formula. */
const FORMULA = /^[=+\-@\t\r]/;

export function toCsv(rows: unknown[][]): string {
  const cell = (value: unknown) => {
    const text = String(value ?? '');
    const safe = typeof value === 'string' && FORMULA.test(text) ? `'${text}` : text;
    return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  return rows.map(row => row.map(cell).join(',')).join('\r\n');
}

/** Saves rows as a file that Excel opens, Bangla included. */
export function downloadSheet(name: string, rows: unknown[][]) {
  const url = URL.createObjectURL(new Blob(['\uFEFF' + toCsv(rows)], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

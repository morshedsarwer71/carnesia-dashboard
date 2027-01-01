import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/** Which code the labels of a product carry. Its stock moves only by scanning that code. */
export enum ScanBy {
  /** Each piece has a number of its own (UID). */
  Piece = 0,
  /** Pieces that were labelled together carry the number of their batch. */
  Batch = 1,
  /** All pieces carry the SKU. */
  Sku = 2,
}
export const SCAN_BY = [ScanBy.Piece, ScanBy.Batch, ScanBy.Sku] as const;

const URL = '/api/v1/admin/stock-labels';

/** What the merchant chose for its labels. */
@Service()
export class StockLabelsApi {
  private readonly http = inject(HttpClient);

  ofNewProducts = async () => (await firstValueFrom(this.http.get<{ scanBy: ScanBy }>(URL))).scanBy;
  setNewProducts = (scanBy: ScanBy) => firstValueFrom(this.http.put(URL, { scanBy }));
  /** Gives how many pieces in stock need a new label. */
  changeAll = (scanBy: ScanBy) =>
    firstValueFrom(this.http.put<number>(`${URL}/products`, { scanBy }));
}

interface Labelled {
  uid: string;
  /** What is printed on the piece. */
  label: string;
}

/** Pieces that look alike on one line, in the order in which they come. */
export function alike<T extends Labelled>(pieces: T[], what: (piece: T) => unknown = () => '') {
  const groups = new Map<string, T[]>();
  for (const piece of pieces) {
    const key = `${piece.label} ${what(piece)}`;
    groups.set(key, [...(groups.get(key) ?? []), piece]);
  }
  return [...groups].map(([key, all]) => ({ key, first: all[0], pieces: all }));
}

/** The pieces that a scan means. Empty when fewer than that are left. */
export function scanned<T extends Labelled>(pieces: T[], code: string, quantity: number) {
  const found = pieces.filter(x => x.label.toLowerCase() === code.toLowerCase());
  return found.length < quantity ? [] : found.slice(0, quantity);
}

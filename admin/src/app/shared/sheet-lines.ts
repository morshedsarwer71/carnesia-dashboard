import { Component, booleanAttribute, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { SheetLine, linesOfSheet } from './sheet-rows';
import { downloadSheet, readSheet } from './spreadsheet';

/** As many as the API looks up at once. */
const MOST = 1000;

export interface FoundLine<T> extends SheetLine {
  product: T;
}

/** Adds many products with their quantity, and price where there is one, from a spreadsheet. */
@Component({
  selector: 'app-sheet-lines',
  imports: [MatButtonModule, MatIconModule, TranslatePipe],
  template: `
    <div class="buttons">
      <input #file hidden type="file" accept=".xlsx,.csv" (change)="choose(file)" />
      <button matButton="outlined" type="button" [disabled]="busy()" (click)="file.click()">
        <mat-icon svgIcon="upload_file" />
        {{ 'sheet.choose' | translate }}
      </button>
      <button matButton type="button" (click)="sample()">{{ 'import.sample' | translate }}</button>
    </div>
    @if (problem(); as problem) {
      <p class="wrong-text" role="alert">{{ problem.text | translate: problem }}</p>
    }
  `,
  styleUrl: './lines.scss',
})
export class SheetLines<T extends { sku: string }> {
  private readonly messages = inject(MessageService);

  /** Gives the products that exist. */
  readonly find = input.required<(skus: string[]) => Promise<T[]>>();
  readonly withPrice = input(false, { transform: booleanAttribute });
  readonly found = output<FoundLine<T>[]>();

  protected readonly busy = signal(false);
  protected readonly problem = signal<{ text: string; what: string } | null>(null);

  protected sample() {
    const price = this.withPrice();
    downloadSheet('lines', [
      ['SKU', 'Quantity', ...(price ? ['Price'] : [])],
      ['POLO-RED-M', 20, ...(price ? [380] : [])],
      ['MUG-1', 12, ...(price ? [150] : [])],
    ]);
  }

  protected async choose(box: HTMLInputElement) {
    const file = box.files?.[0];
    // The same file can then be chosen again after it was corrected.
    box.value = '';
    if (!file) return;
    this.problem.set(null);
    this.busy.set(true);
    try {
      await this.read(file);
    } finally {
      this.busy.set(false);
    }
  }

  private async read(file: File) {
    const wrong = (text: string, what = '') => this.problem.set({ text: `sheet.${text}`, what });
    let lines: SheetLine[] | null;
    try {
      lines = linesOfSheet(await readSheet(file), this.withPrice());
    } catch (err) {
      console.error('The spreadsheet could not be read', err);
      return this.problem.set({ text: 'import.unreadable', what: '' });
    }
    if (!lines) return wrong(this.withPrice() ? 'no_columns_price' : 'no_columns');
    if (!lines.length || lines.length > MOST) return wrong('lines');
    const bad = lines.filter(x => x.quantity === null || (this.withPrice() && x.price === null));
    if (bad.length) return wrong('bad', bad.map(x => x.sku).join(', '));

    let products: T[];
    try {
      products = await this.find()(lines.map(x => x.sku));
    } catch {
      return; // The interceptor has shown and logged the error.
    }
    const bySku = new Map(products.map(x => [x.sku.toLowerCase(), x]));
    const known = lines.flatMap(line => {
      const product = bySku.get(line.sku.toLowerCase());
      return product ? [{ ...line, product }] : [];
    });
    const unknown = lines.filter(x => !bySku.has(x.sku.toLowerCase()));
    if (unknown.length) wrong('unknown', unknown.map(x => x.sku).join(', '));
    if (!known.length) return;
    this.found.emit(known);
    this.messages.done('sheet.added', { count: known.length });
  }
}

import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { downloadSheet, readSheet } from '@shared/spreadsheet';
import { CatalogueApi, ImportResult } from '../catalogue.api';
import { ImportRow, SAMPLE, rowsOf } from './import-rows';

/** As many as the API takes at once. */
const MOST = 1000;

/** Adds many products from a spreadsheet. The file is checked first. */
@Component({
  selector: 'app-product-import',
  imports: [MatButtonModule, MatIconModule, TranslatePipe],
  templateUrl: './product-import.html',
  styles: `
    ol {
      display: grid;
      gap: 6px;
      margin: 0;
      padding-inline-start: 22px;
    }

    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }

    .wrong {
      color: var(--c3);
    }
  `,
})
export class ProductImport {
  private readonly api = inject(CatalogueApi);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);
  protected readonly name = signal('');
  protected readonly rows = signal<ImportRow[]>([]);
  protected readonly wrong = signal('');
  protected readonly checked = signal<ImportResult | null>(null);
  protected readonly busy = signal(false);
  protected readonly most = MOST;

  protected sample = () => downloadSheet('products', SAMPLE);

  protected async choose(box: HTMLInputElement) {
    const file = box.files?.[0];
    box.value = '';
    if (!file) return;
    this.name.set(file.name);
    this.checked.set(null);
    this.wrong.set('');
    this.rows.set([]);
    try {
      const rows = rowsOf(await readSheet(file));
      if (!rows) return this.wrong.set('import.no_columns');
      if (!rows.length) return this.wrong.set('import.no_rows');
      if (rows.length > MOST) return this.wrong.set('import.too_many');
      this.rows.set(rows);
    } catch (err) {
      console.error('The spreadsheet could not be read', err);
      return this.wrong.set('import.unreadable');
    }
    await this.send(true);
  }

  protected async send(checkOnly: boolean) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const result = await this.api.import(this.rows(), checkOnly);
      this.checked.set(result);
      if (result.saved) {
        this.messages.done('import.saved', { count: result.products });
        await this.router.navigate(['/products/list']);
      }
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
  }
}

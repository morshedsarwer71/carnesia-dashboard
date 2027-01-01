import { DatePipe } from '@angular/common';
import { Component, computed, inject, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asPage, asPageSize } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { downloadSheet } from '@shared/spreadsheet';
import { WarehouseApi } from '../warehouse.api';
import { STATUSES, nameOfStatus } from './piece-status';

const asStatus = (x: string | null) => (x && /^\d+$/.test(x) ? Number(x) : null);
const date = new DatePipe('en-US');

/** All UIDs with where they are, to search, narrow down and download. */
@Component({
  selector: 'app-piece-table',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  templateUrl: './piece-table.html',
  styles: `
    :host {
      display: grid;
      gap: var(--gap);
    }

    .code {
      display: block;
      padding: 10px 0;
      color: inherit;
    }

    small {
      display: block;
      font-size: 13.5px;
    }
  `,
})
export class PieceTable {
  private readonly api = inject(WarehouseApi);
  private readonly translate = inject(TranslateService);

  // From the address, which also holds the piece that the page around this list shows.
  private readonly address = toSignal(inject(ActivatedRoute).queryParamMap, {
    requireSync: true,
  });
  protected readonly text = computed(() => this.address().get('text') ?? '');
  protected readonly storeId = computed(() => asStatus(this.address().get('storeId')));
  protected readonly status = computed(() => asStatus(this.address().get('status')));
  protected readonly page = computed(() => asPage(this.address().get('page')));
  protected readonly size = computed(() => asPageSize(this.address().get('size')));
  private readonly filter = computed(() => ({
    text: this.text(),
    storeId: this.storeId(),
    statusId: this.status(),
  }));

  protected readonly statuses = STATUSES;
  protected readonly nameOf = nameOfStatus;
  // Without them the list still works.
  protected readonly stores = resource({
    defaultValue: [],
    loader: () => this.api.stores().catch(() => []),
  });
  protected readonly list = new PagedList(
    this.api.pieces(
      computed(() => ({ ...this.filter(), page: this.page(), pageSize: this.size() }))
    ),
    this.page,
    this.size
  );
  protected readonly busy = signal(false);

  protected async download() {
    this.busy.set(true);
    try {
      const rows = await this.api.allPieces(this.filter());
      const name = (key: string): string => this.translate.instant(key);
      const day = (x: string | null) => (x ? (date.transform(x, 'yyyy-MM-dd') ?? '') : '');
      const withCost = rows.some(x => x.cost !== null);
      downloadSheet('uid', [
        [
          'UID',
          name('product.product'),
          'SKU',
          name('purchase.status'),
          name('stock.store'),
          name('piece.place'),
          name('purchase.one'),
          ...(withCost ? [name('purchase.price')] : []),
          name('label.expiry'),
          name('piece.order'),
          name('piece.made'),
          name('piece.changed'),
          name('piece.changed_by'),
        ],
        ...rows.map(x => [
          x.uid,
          x.productName,
          x.sku,
          name(nameOfStatus(x.statusId)),
          x.storeName,
          x.binName ?? '',
          x.poCode,
          ...(withCost ? [x.cost ?? ''] : []),
          day(x.expiryDate),
          x.orderCode ?? '',
          day(x.madeAt),
          day(x.changedAt),
          x.changedBy ?? '',
        ]),
      ]);
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
  }
}

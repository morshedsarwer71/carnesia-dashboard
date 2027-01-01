import { DatePipe } from '@angular/common';
import { HttpContext, httpResource } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { AuthService } from '@core/auth.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { asNumber, asText } from '@shared/paged-list';
import { downloadSheet } from '@shared/spreadsheet';
import { TakaPipe } from '@shared/taka.pipe';
import { Store } from '../warehouse/warehouse.models';
import { daysOf } from './period';
import { PurchaseRow } from './reports.api';

/** As many purchases as are read at once. */
const MOST = 1000;

/** What was ordered, what arrived, and how much of it has labels and lies on a shelf. */
@Component({
  selector: 'app-purchase-report',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
    TakaPipe,
  ],
  template: `
    <div class="filters">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'report.from' | translate }}</mat-label>
        <input
          #first
          matInput
          type="date"
          [value]="days().from"
          [max]="days().to"
          (change)="first.value && show({ from: first.value })"
        />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'report.to' | translate }}</mat-label>
        <input
          #last
          matInput
          type="date"
          [value]="days().to"
          [min]="days().from"
          (change)="last.value && show({ to: last.value })"
        />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'purchase.to_store' | translate }}</mat-label>
        <mat-select
          canSelectNullableOptions
          [value]="storeId()"
          (valueChange)="show({ storeId: $event })"
        >
          <mat-option [value]="null">{{ 'report.all' | translate }}</mat-option>
          @for (store of stores.value(); track store.storeId) {
            <mat-option [value]="store.storeId">{{ store.storeName }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'report.find_purchase' | translate }}</mat-label>
        <input
          #box
          matInput
          type="search"
          [value]="text()"
          (input)="show({ text: box.value.trim() || null })"
        />
      </mat-form-field>
    </div>

    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="report.reload()" />
    } @else if (loaded()) {
      <div [class.loading]="report.isLoading()" [attr.aria-busy]="report.isLoading()">
        <dl class="tiles">
          <div class="card">
            <dt>{{ 'report.received_pieces' | translate }}</dt>
            <dd>{{ total().received }} / {{ total().ordered }}</dd>
          </div>
          <div class="card">
            <dt>{{ 'report.received_value' | translate }}</dt>
            <dd>{{ total().value | taka }}</dd>
          </div>
        </dl>
        <div class="toolbar above-table">
          <span class="muted">{{ 'report.purchase_about' | translate }}</span>
          <span class="fill"></span>
          <button
            matButton="outlined"
            type="button"
            [disabled]="!rows().length"
            (click)="download()"
          >
            <mat-icon svgIcon="download" />
            {{ 'report.download' | translate }}
          </button>
        </div>
        <div class="table-box">
          <table class="table">
            <thead>
              <tr>
                <th>{{ 'product.product' | translate }}</th>
                <th class="wide-only">{{ 'purchase.one' | translate }}</th>
                <th class="number wide-only">{{ 'purchase.price' | translate }}</th>
                <th class="number">{{ 'purchase.arrived' | translate }}</th>
                <th class="number desktop-only">{{ 'report.not_arrived' | translate }}</th>
                <th class="number">{{ 'purchase.labelled' | translate }}</th>
                <th class="number desktop-only">{{ 'purchase.shelved' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track row.poCode + row.productCode) {
                <tr>
                  <td>
                    {{ row.productName }}
                    <br />
                    <span class="muted">{{ row.sku }} · {{ row.vendorName }}</span>
                  </td>
                  <td class="wide-only">
                    @if (mayOpen) {
                      <a [routerLink]="['/warehouse/purchases', row.poCode]">{{ row.poCode }}</a>
                    } @else {
                      {{ row.poCode }}
                    }
                    <br />
                    <span class="muted">
                      {{ row.creationDate | date: 'dd/MM/yyyy' }} · {{ row.recvWarehouse }}
                    </span>
                  </td>
                  <td class="number wide-only">{{ row.liftingPrice | taka }}</td>
                  <td class="number">{{ row.recvPoQty }} / {{ row.poQty }}</td>
                  <td class="number desktop-only">{{ row.notArrived }}</td>
                  <td class="number">{{ row.uidGenerated }}</td>
                  <td class="number desktop-only">{{ row.inScanComplete }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="muted">{{ 'report.none' | translate }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styleUrl: './reports.scss',
})
export class PurchaseReportPage {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly translate = inject(TranslateService);
  protected readonly mayOpen = inject(AuthService).can('purchase-orders.view');

  // All from the address, so that a report can be sent as a link.
  readonly from = input('', { transform: asText });
  readonly to = input('', { transform: asText });
  readonly storeId = input(null, { transform: asNumber });
  readonly text = input('', { transform: asText });

  protected readonly days = computed(() => {
    const usual = daysOf('days30');
    return { from: this.from() || usual.from, to: this.to() || usual.to };
  });
  protected readonly stores = httpResource<Store[]>(() => '/api/v1/admin/stores', {
    defaultValue: [],
  });
  protected readonly report = httpResource<PurchaseRow[]>(() => ({
    url: '/api/v1/admin/reports/purchase-orders',
    method: 'POST',
    body: {
      poFromDate: this.days().from,
      poToDate: this.days().to,
      storeId: this.storeId() ?? 0,
      previous: 0,
      next: MOST,
    },
    context: new HttpContext().set(SHOWS_OWN_ERROR, true),
  }));
  protected readonly problem = problemOfResource(this.report);
  /** The report before stays on the page while the next one loads. */
  protected readonly loaded = linkedSignal<PurchaseRow[] | undefined, PurchaseRow[] | undefined>({
    source: () => (this.report.hasValue() ? this.report.value() : undefined),
    computation: (now, before) => now ?? before?.value,
  });
  protected readonly rows = computed(() => {
    const word = this.text().toLowerCase();
    return (this.loaded() ?? []).filter(x =>
      [x.productName, x.sku, x.vendorName, x.poCode].some(y => y.toLowerCase().includes(word))
    );
  });
  protected readonly total = computed(() => {
    const sum = (of: (x: PurchaseRow) => number) => this.rows().reduce((all, x) => all + of(x), 0);
    return {
      ordered: sum(x => x.poQty),
      received: sum(x => x.recvPoQty),
      value: sum(x => x.recvPoQty * x.liftingPrice),
    };
  });

  protected show = (queryParams: Record<string, string | number | null>) =>
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });

  protected download() {
    const name = (key: string): string => this.translate.instant(key);
    downloadSheet(`purchases-${this.days().from}-${this.days().to}`, [
      [
        name('purchase.ordered_on'),
        name('purchase.one'),
        name('vendor.one'),
        name('purchase.to_store'),
        name('product.product'),
        'SKU',
        name('purchase.price'),
        name('purchase.ordered'),
        name('purchase.arrived'),
        name('report.not_arrived'),
        name('purchase.labelled'),
        name('purchase.shelved'),
      ],
      ...this.rows().map(x => [
        x.creationDate.slice(0, 10),
        x.poCode,
        x.vendorName,
        x.recvWarehouse,
        x.productName,
        x.sku,
        x.liftingPrice,
        x.poQty,
        x.recvPoQty,
        x.notArrived,
        x.uidGenerated,
        x.inScanComplete,
      ]),
    ]);
  }
}

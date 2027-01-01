import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { asNumber, asText } from '@shared/paged-list';
import { downloadSheet } from '@shared/spreadsheet';
import { TakaPipe } from '@shared/taka.pipe';
import { Store } from '../warehouse/warehouse.models';
import { ReportFilters } from './report-filters';
import { ReportsApi, StockReport } from './reports.api';

const SORTS = ['value', 'short', 'idle'];
const DAYS = [7, 30, 90, 180];

/** What is in stock, what it cost and how long it lasts. */
@Component({
  selector: 'app-stock-report',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
    ReportFilters,
    TakaPipe,
  ],
  template: `
    <div class="filters">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'report.show' | translate }}</mat-label>
        <mat-select [value]="order()" (valueChange)="show({ sort: $event })">
          @for (option of sorts; track option) {
            <mat-option [value]="option">{{ 'report.stock_' + option | translate }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'report.sold_in' | translate }}</mat-label>
        <mat-select [value]="period()" (valueChange)="show({ days: $event })">
          @for (option of dayChoices; track option) {
            <mat-option [value]="option">
              {{ 'report.last_days' | translate: { count: option } }}
            </mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'report.place' | translate }}</mat-label>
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
      <app-report-filters [brandId]="brandId()" [categoryId]="categoryId()" [text]="text()" />
    </div>

    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="report.reload()" />
    } @else if (shown(); as all) {
      <div [class.loading]="report.isLoading()" [attr.aria-busy]="report.isLoading()">
        <dl class="tiles">
          <div class="card">
            <dt>{{ 'report.in_stock' | translate }}</dt>
            <dd>{{ all.pieces }}</dd>
          </div>
          @if (all.value !== null) {
            <div class="card">
              <dt>{{ 'report.value' | translate }}</dt>
              <dd>{{ all.value | taka }}</dd>
            </div>
          }
        </dl>
        <div class="toolbar above-table">
          <span class="muted">{{ 'report.stock_about' | translate }}</span>
          <span class="fill"></span>
          <button
            matButton="outlined"
            type="button"
            [disabled]="busy() || !all.rows.length"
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
                <th class="number">{{ 'report.in_stock' | translate }}</th>
                <th class="number wide-only">{{ 'report.sold' | translate }}</th>
                <th class="number">{{ 'report.days_left' | translate }}</th>
                @if (all.value !== null) {
                  <th class="number wide-only">{{ 'report.cost_each' | translate }}</th>
                  <th class="number">{{ 'report.value' | translate }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (row of all.rows; track row.productCode) {
                <tr>
                  <td>
                    {{ row.name }}
                    <br />
                    <span class="muted">{{ row.sku }}</span>
                  </td>
                  <td class="number">{{ row.stock }}</td>
                  <td class="number wide-only">{{ row.sold }}</td>
                  <td class="number">{{ row.daysLeft ?? '–' }}</td>
                  @if (all.value !== null) {
                    <td class="number wide-only">
                      {{ row.cost === null ? '–' : (row.cost | taka) }}
                      @if (row.lowestCost !== row.highestCost) {
                        <br />
                        <span class="muted">
                          {{ row.lowestCost | taka }} – {{ row.highestCost | taka }},
                          {{ 'report.last_cost' | translate }} {{ row.lastCost | taka }}
                        </span>
                      }
                    </td>
                    <td class="number">{{ row.value === null ? '–' : (row.value | taka) }}</td>
                  }
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="muted">{{ 'report.none' | translate }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (all.count > all.rows.length) {
          <p class="muted">
            {{ 'report.first_rows' | translate: { shown: all.rows.length, all: all.count } }}
          </p>
        }
      </div>
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styleUrl: './reports.scss',
})
export class StockReportPage {
  private readonly api = inject(ReportsApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly translate = inject(TranslateService);

  // All from the address, so that a report can be sent as a link.
  readonly sort = input('');
  readonly days = input(30, { transform: (x: unknown) => asNumber(x) ?? 30 });
  readonly storeId = input(null, { transform: asNumber });
  readonly brandId = input('', { transform: asText });
  readonly categoryId = input('', { transform: asText });
  readonly text = input('', { transform: asText });

  protected readonly sorts = SORTS;
  protected readonly dayChoices = DAYS;
  protected readonly order = computed(() => SORTS.find(x => x === this.sort()) ?? 'value');
  protected readonly period = computed(() => DAYS.find(x => x === this.days()) ?? 30);
  private readonly query = computed(() => ({
    sort: this.order(),
    days: this.period(),
    storeId: this.storeId() ?? '',
    brandId: this.brandId(),
    categoryId: this.categoryId(),
    text: this.text(),
  }));
  protected readonly stores = httpResource<Store[]>(() => '/api/v1/admin/stores', {
    defaultValue: [],
  });
  protected readonly report = this.api.stock(this.query);
  protected readonly problem = problemOfResource(this.report);
  /** The report before stays on the page while the next one loads. */
  protected readonly shown = linkedSignal<StockReport | undefined, StockReport | undefined>({
    source: () => (this.report.hasValue() ? this.report.value() : undefined),
    computation: (now, before) => now ?? before?.value,
  });
  protected readonly busy = signal(false);

  protected show = (queryParams: Record<string, string | number | null>) =>
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });

  protected async download() {
    this.busy.set(true);
    try {
      const all = await this.api.allOf<StockReport>('stock', this.query());
      const name = (key: string) => this.translate.instant(key);
      const costs = all.value !== null;
      downloadSheet('stock', [
        [
          name('product.product'),
          'SKU',
          ...[
            'in_stock',
            'sold',
            'days_left',
            ...(costs ? ['cost_each', 'lowest_cost', 'highest_cost', 'last_cost', 'value'] : []),
          ].map(x => name(`report.${x}`)),
        ],
        ...all.rows.map(x => [
          x.name,
          x.sku,
          x.stock,
          x.sold,
          x.daysLeft ?? '',
          ...(costs
            ? [x.cost, x.lowestCost, x.highestCost, x.lastCost, x.value].map(y => y ?? '')
            : []),
        ]),
      ]);
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
  }
}

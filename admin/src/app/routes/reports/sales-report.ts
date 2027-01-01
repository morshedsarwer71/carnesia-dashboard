import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Bar, BarChart } from '@shared/bar-chart';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { asText } from '@shared/paged-list';
import { downloadSheet } from '@shared/spreadsheet';
import { TakaPipe } from '@shared/taka.pipe';
import { Store } from '../warehouse/warehouse.models';
import { PERIODS, Period, daysOf, keysOf } from './period';
import { ReportFilters } from './report-filters';
import { ReportsApi, SalesReport, SalesRow } from './reports.api';

const GROUPS = ['day', 'month', 'place', 'product', 'category', 'brand'];
const taka = new TakaPipe();
const date = new DatePipe('en-US');

/** Sales, discounts, returns and profit, online and at the tills. */
@Component({
  selector: 'app-sales-report',
  imports: [
    DatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
    BarChart,
    LoadProblem,
    ReportFilters,
    TakaPipe,
  ],
  template: `
    <div class="filters">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'report.period' | translate }}</mat-label>
        <mat-select [value]="known()" (valueChange)="choose($event)">
          @for (option of periods; track option) {
            <mat-option [value]="option">{{ 'report.' + option | translate }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      @if (known() === 'own') {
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
      }
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'report.by' | translate }}</mat-label>
        <mat-select [value]="group()" (valueChange)="show({ by: $event })">
          @for (option of groups; track option) {
            <mat-option [value]="option">{{ 'report.by_' + option | translate }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'report.place' | translate }}</mat-label>
        <mat-select
          canSelectNullableOptions
          [value]="place() || null"
          (valueChange)="show({ place: $event })"
        >
          <mat-option [value]="null">{{ 'report.all' | translate }}</mat-option>
          <mat-option value="online">{{ 'report.online' | translate }}</mat-option>
          @for (store of stores.value(); track store.storeId) {
            <mat-option [value]="store.storeId + ''">{{ store.storeName }}</mat-option>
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
            <dt>{{ 'report.net' | translate }}</dt>
            <dd>{{ all.total.net | taka }}</dd>
          </div>
          @if (all.total.profit !== null) {
            <div class="card">
              <dt>{{ 'report.profit' | translate }}</dt>
              <dd>{{ all.total.profit | taka }}</dd>
            </div>
          }
          <div class="card">
            <dt>{{ 'report.pieces' | translate }}</dt>
            <dd>{{ all.total.pieces }}</dd>
          </div>
          <div class="card">
            <dt>{{ 'report.returned' | translate }}</dt>
            <dd>{{ all.total.returned | taka }}</dd>
          </div>
        </dl>

        @if (bars().length > 1) {
          <section class="card">
            <h2>{{ 'report.net' | translate }}</h2>
            <app-bar-chart [bars]="bars()" [label]="'report.net' | translate" />
          </section>
        }

        <div class="toolbar">
          <span class="muted">{{ 'report.sales_about' | translate }}</span>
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
                <th>{{ 'report.by_' + group() | translate }}</th>
                <th class="number">{{ 'report.pieces' | translate }}</th>
                <th class="number wide-only">{{ 'report.sales' | translate }}</th>
                <th class="number wide-only">{{ 'report.discount' | translate }}</th>
                <th class="number wide-only">{{ 'report.returned' | translate }}</th>
                <th class="number">{{ 'report.net' | translate }}</th>
                @if (all.total.profit !== null) {
                  <th class="number wide-only">{{ 'report.cost' | translate }}</th>
                  <th class="number">{{ 'report.profit' | translate }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (row of all.rows; track row.key) {
                <tr>
                  <td>
                    {{ nameOf(row) }}
                    @if (row.sku) {
                      <br />
                      <span class="muted">{{ row.sku }}</span>
                    }
                  </td>
                  <td class="number">{{ row.pieces }}</td>
                  <td class="number wide-only">{{ row.sales | taka }}</td>
                  <td class="number wide-only">{{ row.discount | taka }}</td>
                  <td class="number wide-only">{{ row.returned | taka }}</td>
                  <td class="number">{{ row.net | taka }}</td>
                  @if (all.total.profit !== null) {
                    <td class="number wide-only">{{ row.cost | taka }}</td>
                    <td class="number">{{ row.profit | taka }}</td>
                  }
                </tr>
              } @empty {
                <tr>
                  <td colspan="8" class="muted">{{ 'report.none' | translate }}</td>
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
        <p class="muted">{{ all.from | date: 'dd/MM/yyyy' }} – {{ all.to | date: 'dd/MM/yyyy' }}</p>
      </div>
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styleUrl: './reports.scss',
})
export class SalesReportPage {
  private readonly api = inject(ReportsApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly translate = inject(TranslateService);

  // All from the address, so that a report can be sent as a link.
  readonly period = input('');
  readonly from = input('', { transform: asText });
  readonly to = input('', { transform: asText });
  readonly by = input('');
  readonly place = input('', { transform: asText });
  readonly brandId = input('', { transform: asText });
  readonly categoryId = input('', { transform: asText });
  readonly text = input('', { transform: asText });

  protected readonly periods = PERIODS;
  protected readonly groups = GROUPS;
  protected readonly known = computed(
    () => PERIODS.find(x => x === this.period()) ?? ('days30' as Period)
  );
  protected readonly group = computed(() => GROUPS.find(x => x === this.by()) ?? 'day');
  protected readonly days = computed(() => {
    const period = this.known();
    if (period !== 'own') return daysOf(period);
    const usual = daysOf('days30');
    return { from: this.from() || usual.from, to: this.to() || usual.to };
  });
  private readonly query = computed(() => ({
    ...this.days(),
    by: this.group(),
    place: this.place(),
    brandId: this.brandId(),
    categoryId: this.categoryId(),
    text: this.text(),
  }));
  protected readonly stores = httpResource<Store[]>(() => '/api/v1/admin/stores', {
    defaultValue: [],
  });
  protected readonly report = this.api.sales(this.query);
  protected readonly problem = problemOfResource(this.report);
  /** The report before stays on the page while the next one loads. */
  protected readonly shown = linkedSignal<SalesReport | undefined, SalesReport | undefined>({
    source: () => (this.report.hasValue() ? this.report.value() : undefined),
    computation: (now, before) => now ?? before?.value,
  });
  protected readonly bars = computed<Bar[]>(() => {
    const report = this.report.hasValue() ? this.report.value() : undefined;
    const by = this.group();
    if (!report || (by !== 'day' && by !== 'month')) return [];
    const rows = new Map(report.rows.map(x => [x.key, x]));
    const profit = this.translate.instant('report.profit');
    return keysOf(by, report.from, report.to).map(key => {
      const row = rows.get(key);
      return {
        label: dayText(key),
        value: row?.net ?? 0,
        shown: taka.transform(row?.net ?? 0),
        note: row?.profit == null ? undefined : `${profit}: ${taka.transform(row.profit)}`,
      };
    });
  });
  protected readonly busy = signal(false);

  protected nameOf(row: SalesRow): string {
    if (row.key === 'online') return this.translate.instant('report.online');
    if (/^\d{4}-\d{2}/.test(row.key) && ['day', 'month'].includes(this.group()))
      return dayText(row.key);
    return row.name || row.key || this.translate.instant('report.without');
  }

  protected choose(period: Period) {
    const { from, to } = this.days();
    this.show(period === 'own' ? { period, from, to } : { period, from: null, to: null });
  }

  protected show = (queryParams: Record<string, string | null>) =>
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });

  protected async download() {
    this.busy.set(true);
    try {
      const all = await this.api.allOf<SalesReport>('sales', this.query());
      const keys = ['pieces', 'sales', 'discount', 'returned', 'net'] as const;
      const more = all.total.profit === null ? [] : (['cost', 'profit'] as const);
      const columns = [...keys, ...more];
      const name = (key: string) => this.translate.instant(`report.${key}`);
      downloadSheet(`sales-${all.from.slice(0, 10)}-${all.to.slice(0, 10)}`, [
        [name(`by_${this.group()}`), 'SKU', ...columns.map(name)],
        ...all.rows.map(x => [this.nameOf(x), x.sku ?? '', ...columns.map(key => x[key])]),
      ]);
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
  }
}

export const dayText = (key: string) =>
  key.length === 7
    ? (date.transform(`${key}-01`, 'MM/yyyy') ?? key)
    : (date.transform(key, 'dd/MM/yyyy') ?? key);

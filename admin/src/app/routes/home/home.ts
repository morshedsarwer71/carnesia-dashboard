import { Component, computed, inject, resource } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MenuService } from '@core/menu';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Bar, BarChart } from '@shared/bar-chart';
import { TakaPipe } from '@shared/taka.pipe';
import { OrdersApi } from '../orders/orders.api';
import { daysOf, keysOf } from '../reports/period';
import { ReportsApi } from '../reports/reports.api';

const taka = new TakaPipe();
const short = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`;

/** What the day looks like, and the way to each module. */
@Component({
  selector: 'app-home',
  imports: [RouterLink, MatIconModule, TranslatePipe, BarChart, TakaPipe],
  template: `
    <p class="hello">{{ 'home.hello' | translate: { name: user()?.name } }}</p>

    @if (user() && !user()!.isApproved) {
      <section class="card" role="status">
        <h2>{{ 'home.not_open' | translate }}</h2>
        <p>{{ 'home.not_open_about' | translate }}</p>
      </section>
    }

    @if (figures(); as all) {
      <dl class="tiles">
        @for (tile of all.tiles; track tile.name) {
          <div class="card">
            <dt>{{ tile.name | translate }}</dt>
            <dd>{{ tile.amount | taka }}</dd>
          </div>
        }
      </dl>
      <section class="card">
        <h2>
          <a routerLink="/reports/sales">{{ 'home.sales_30' | translate }}</a>
        </h2>
        <app-bar-chart [bars]="all.bars" [label]="'home.sales_30' | translate" />
      </section>
    }

    @if (waiting().length) {
      <section class="card">
        <h2>{{ 'home.waiting' | translate }}</h2>
        <div class="steps">
          @for (step of waiting(); track step.step) {
            <a routerLink="/orders" [queryParams]="{ step: step.step }">
              <strong>{{ step.count }}</strong>
              {{ 'order.step_' + step.step | translate }}
            </a>
          }
        </div>
      </section>
    }

    <div class="modules tiles">
      @for (item of modules(); track item.route) {
        <a class="tile" [routerLink]="item.route">
          <mat-icon [svgIcon]="item.icon" />
          <strong>{{ 'menu.' + item.name | translate }}</strong>
        </a>
      }
    </div>
  `,
  styleUrl: '../reports/reports.scss',
  styles: `
    h2 a {
      color: inherit;
    }

    .steps {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .steps a {
      padding: 10px 14px;
      color: inherit;
      text-decoration: none;
      border: 1px solid var(--line);
      border-radius: 8px;
    }
  `,
})
export class Home {
  private readonly menu = inject(MenuService);
  private readonly auth = inject(AuthService);
  private readonly translate = inject(TranslateService);
  private readonly orders = inject(OrdersApi);
  protected readonly user = this.auth.user;
  protected readonly modules = computed(() => this.menu.items().filter(x => x.route !== '/home'));

  // The figures are an extra here. Their own pages say what is wrong when they fail.
  private readonly report = inject(ReportsApi).sales(
    computed(() =>
      this.auth.can('reports.revenue') ? { ...daysOf('days30'), by: 'day' } : undefined
    )
  );
  private readonly counts = resource({
    defaultValue: [],
    loader: async () => (this.auth.can('orders.view') ? this.orders.counts().catch(() => []) : []),
  });
  protected readonly waiting = computed(() => this.counts.value().filter(x => x.count));
  protected readonly figures = computed(() => {
    if (!this.report.hasValue()) return null;
    const report = this.report.value();
    const rows = new Map(report.rows.map(x => [x.key, x]));
    const now = rows.get(report.to.slice(0, 10));
    const profit = this.translate.instant('report.profit');
    const seesProfit = report.total.profit !== null;
    const bars: Bar[] = keysOf('day', report.from, report.to).map(day => {
      const row = rows.get(day);
      return {
        label: short(day),
        value: row?.net ?? 0,
        shown: taka.transform(row?.net ?? 0),
        note: row?.profit == null ? undefined : `${profit}: ${taka.transform(row.profit)}`,
      };
    });
    return {
      bars,
      tiles: [
        { name: 'home.net_today', amount: now?.net ?? 0 },
        ...(seesProfit ? [{ name: 'home.profit_today', amount: now?.profit ?? 0 }] : []),
        { name: 'home.net_30', amount: report.total.net },
        ...(seesProfit ? [{ name: 'home.profit_30', amount: report.total.profit ?? 0 }] : []),
      ],
    };
  });
}

import { DatePipe } from '@angular/common';
import { Component, computed, inject, resource } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { TakaPipe } from '@shared/taka.pipe';
import { AccountsApi } from './accounts.api';

/** The couriers and stores that still have money of the merchant. */
@Component({
  selector: 'app-collect',
  imports: [DatePipe, RouterLink, MatIconModule, TranslatePipe, LoadProblem, TakaPipe],
  template: `
    <p class="muted">{{ 'money.about' | translate }}</p>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="all.reload()" />
    } @else {
      @for (group of groups(); track group.source) {
        <h2>
          {{ group.name | translate }}
          @if (group.rows.length) {
            <span class="muted">{{ group.total | taka }}</span>
          }
        </h2>
        <div class="holders">
          @for (holder of group.rows; track holder.id) {
            <a class="card" [routerLink]="['/accounts/collect', group.source, holder.id]">
              <strong>{{ holder.name }}</strong>
              <span class="amount">{{ holder.amount | taka }}</span>
              <span class="muted">
                {{ group.count | translate: { count: holder.count } }} ·
                {{ 'due.since' | translate }} {{ holder.since | date: 'dd/MM/yyyy' }}
              </span>
            </a>
          } @empty {
            <p class="muted">{{ group.none | translate }}</p>
          }
        </div>
      } @empty {
        <p class="muted" role="status">{{ 'loading' | translate }}</p>
      }
    }
  `,
  styles: `
    h2 {
      display: flex;
      gap: 10px;
      align-items: baseline;
      margin: 8px 0 0;
      font-size: 18px;
    }

    p {
      margin: 0;
    }

    .holders {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
      gap: var(--gap);
    }

    .card {
      gap: 6px;
      color: inherit;
      text-decoration: none;
    }

    .amount {
      font-size: 22px;
      font-weight: 600;
    }
  `,
})
export class Collect {
  private readonly api = inject(AccountsApi);

  protected readonly all = resource({
    loader: () => Promise.all([this.api.holders('couriers'), this.api.holders('stores')]),
  });
  protected readonly problem = problemOfResource(this.all);
  protected readonly groups = computed(() => {
    if (!this.all.hasValue()) return [];
    const [couriers, stores] = this.all.value();
    const sum = (rows: typeof couriers) => rows.reduce((x, y) => x + y.amount, 0);
    return [
      {
        source: 'couriers',
        name: 'money.from_couriers',
        count: 'money.orders',
        none: 'money.none_couriers',
        rows: couriers,
        total: sum(couriers),
      },
      {
        source: 'stores',
        name: 'money.from_stores',
        count: 'money.bills',
        none: 'money.none_stores',
        rows: stores,
        total: sum(stores),
      },
    ];
  });
}

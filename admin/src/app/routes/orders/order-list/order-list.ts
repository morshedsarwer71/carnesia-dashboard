import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asPage, asPageSize, asText } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { TakaPipe } from '@shared/taka.pipe';
import { OrderStatusPill } from '../order-status';
import { OrdersApi } from '../orders.api';
import { SOURCES, STEPS, Step, sourceText } from '../orders.models';

/** The orders of one step. Opens with those that wait for a call. */
@Component({
  selector: 'app-order-list',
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
    OrderStatusPill,
    TakaPipe,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  templateUrl: './order-list.html',
  styles: `
    .code {
      display: block;
      padding: 10px 0;
      color: inherit;
    }

    .count {
      padding: 1px 8px;
      margin-inline-start: 4px;
      font-size: 13px;
      background: var(--tile);
      border-radius: 99px;
    }
  `,
})
export class OrderList {
  private readonly api = inject(OrdersApi);
  private readonly auth = inject(AuthService);

  readonly text = input('', { transform: asText });
  readonly step = input('', { transform: asText });
  readonly source = input('', { transform: asText });
  readonly from = input('', { transform: asText });
  readonly to = input('', { transform: asText });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly canAdd = this.auth.can('orders.place');
  protected readonly steps = [...STEPS, 'all'] as const;
  protected readonly sources = SOURCES;
  protected readonly sourceText = sourceText;
  /** The address holds no step for the first list, and "all" for every order. */
  protected readonly shown = computed(
    () => this.steps.find(x => x === this.step()) ?? this.steps[0]
  );
  protected readonly filtered = computed(
    () => !!(this.text() || this.source() || this.from() || this.to())
  );

  protected readonly list = new PagedList(
    this.api.orders(
      computed(() => ({
        text: this.text(),
        step: this.shown() === 'all' ? '' : this.shown(),
        source: this.source(),
        from: this.from(),
        to: this.to(),
        page: this.page(),
        pageSize: this.size(),
      }))
    ),
    this.page,
    this.size
  );

  /** Counted again with each list that is opened. Without them the tabs still work. */
  private readonly counts = resource({ params: this.shown, loader: this.api.counts });
  protected readonly countOf = (step: Step | 'all') =>
    (this.counts.hasValue() && this.counts.value().find(x => x.step === step)?.count) || 0;
}

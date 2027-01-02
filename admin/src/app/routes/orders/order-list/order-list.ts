import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asPage, asPageSize, asText } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { TakaPipe } from '@shared/taka.pipe';
import { firstValueFrom } from 'rxjs';
import { BookForm } from '../couriers/book-form';
import { DispatchForm } from '../couriers/dispatch-form';
import { OrderStatusPill } from '../order-status';
import { OrdersApi } from '../orders.api';
import { OrderLine, SOURCES, STEPS, Step, sourceText } from '../orders.models';

/** What can be done with several orders of a step at once, and who may do it. */
const BULK = {
  verified: { text: 'pick.make', permission: 'orders.pack' },
  packed: { text: 'courier.give', permission: 'orders.dispatch' },
  courier: { text: 'order.deliver', permission: 'orders.dispatch' },
} as const;

/** The orders of one step. Opens with those that wait for a call. */
@Component({
  selector: 'app-order-list',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatCheckboxModule,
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

    .list {
      display: inline-block;
      padding-bottom: 10px;
      font-size: 13.5px;
      color: var(--mut);
    }

    .tick {
      width: 48px;
      padding-inline-end: 0;
    }

    .bulk {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      align-items: center;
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
  private readonly confirm = inject(Confirm);
  private readonly dialog = inject(MatDialog);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);

  readonly text = input('', { transform: asText });
  readonly step = input('', { transform: asText });
  readonly source = input('', { transform: asText });
  readonly from = input('', { transform: asText });
  readonly to = input('', { transform: asText });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly canAdd = this.auth.can('orders.place');
  protected readonly canPack = this.auth.can('orders.pack');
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

  protected readonly bulk = computed(() => {
    const step = this.shown();
    const action = step in BULK ? BULK[step as keyof typeof BULK] : undefined;
    return action && this.auth.can(action.permission) ? action : undefined;
  });
  /** An order cannot be on two pick lists. */
  protected readonly free = (row: OrderLine) =>
    this.shown() !== 'verified' || row.pickListCode === null;
  protected readonly freeRows = computed(() => this.list.rows().filter(this.free));
  /** Starts empty with each list, so nothing out of sight is chosen. */
  protected readonly chosen = linkedSignal<unknown, ReadonlySet<string>>({
    source: this.list.rows,
    computation: () => new Set(),
  });
  protected readonly busy = signal(false);

  protected choose(code: string, on: boolean) {
    this.chosen.update(x => new Set(on ? [...x, code] : [...x].filter(y => y !== code)));
  }

  protected chooseAll(on: boolean) {
    this.chosen.set(new Set(on ? this.freeRows().map(x => x.code) : []));
  }

  /** Packed orders can be booked at a courier company before they leave. */
  protected readonly canBook = computed(
    () =>
      this.shown() === 'packed' &&
      ['orders.dispatch', 'parcels.book', 'parcels.view'].every(x => this.auth.can(x))
  );

  protected runBulk = () => this.withChosen(x => this.work(x));
  protected book = () =>
    this.withChosen(data =>
      firstValueFrom(
        this.dialog.open(BookForm, { data, width: '520px', disableClose: true }).afterClosed()
      )
    );

  private async withChosen(what: (orders: OrderLine[]) => Promise<unknown>) {
    const orders = this.list.rows().filter(x => this.chosen().has(x.code));
    if (this.busy() || orders.length === 0) return;
    this.busy.set(true);
    try {
      await what(orders);
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
    this.list.reload();
    this.counts.reload();
  }

  private async work(orders: OrderLine[]) {
    const codes = orders.map(x => x.code);
    const params = { count: codes.length };
    if (this.shown() === 'verified') {
      const pickList = await this.api.addPickList(codes);
      await this.router.navigate(['/orders/pick-lists', pickList]);
    } else if (this.shown() === 'packed') {
      const open = this.dialog.open<DispatchForm, OrderLine[], boolean>(DispatchForm, {
        data: orders,
        width: '520px',
      });
      if (await firstValueFrom(open.afterClosed())) this.messages.done('courier.done_give', params);
    } else {
      const question = { text: 'order.ask_deliver_many', params, yes: 'order.deliver' };
      if (!(await firstValueFrom(this.confirm.ask(question)))) return;
      await this.api.deliver(codes);
      this.messages.done('order.done_deliver_many', params);
    }
  }

  /** Counted again with each list that is opened. Without them the tabs still work. */
  private readonly counts = resource({ params: this.shown, loader: this.api.counts });
  protected readonly countOf = (step: Step | 'all') =>
    (this.counts.hasValue() && this.counts.value().find(x => x.step === step)?.count) || 0;
}

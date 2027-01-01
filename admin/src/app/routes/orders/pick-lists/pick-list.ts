import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { firstValueFrom } from 'rxjs';
import { OrderStatusPill } from '../order-status';
import { OrdersApi } from '../orders.api';
import { OrderLine, OrderStatus } from '../orders.models';
import { PackLines } from '../packing/pack-lines';

/** One pick list: what to fetch from which shelf, and the orders to pack it for. */
@Component({
  selector: 'app-pick-list',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
    LoadProblem,
    OrderStatusPill,
    PackLines,
  ],
  template: `
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (data.hasValue()) {
      @let list = data.value()!;
      <div class="top">
        <a matButton routerLink="/orders/pick-lists">
          <mat-icon svgIcon="arrow_back" />
          {{ 'pick.title' | translate }}
        </a>
        <a matButton="outlined" [routerLink]="['/print/invoices/pick-list', list.code]">
          <mat-icon svgIcon="print" />
          {{ 'invoice.many' | translate }}
        </a>
      </div>

      <section class="card">
        <h2>{{ list.code }}</h2>
        <dl>
          <div>
            <dt>{{ 'transfer.date' | translate }}</dt>
            <dd>{{ list.createdAt | date: 'dd/MM/yyyy, h:mm a' }}</dd>
          </div>
          <div>
            <dt>{{ 'purchase.created_by' | translate }}</dt>
            <dd>{{ list.createdBy }}</dd>
          </div>
          <div>
            <dt>{{ 'pick.packed_of' | translate }}</dt>
            <dd>{{ list.packedOrders }} / {{ list.orders }}</dd>
          </div>
        </dl>
      </section>

      <h2>{{ 'pick.fetch' | translate }}</h2>
      <app-pack-lines [lines]="list.products" />

      <h2>{{ 'pick.orders' | translate }}</h2>
      <div class="table-box">
        <table class="table">
          <tbody>
            @for (row of list.lines; track row.code) {
              <tr>
                <td>
                  <a class="bin" [routerLink]="['/orders', row.code]">
                    <strong>{{ row.code }}</strong>
                    <br />
                    <span class="muted">{{ row.customerName }}</span>
                  </a>
                </td>
                <td class="wide-only number">
                  {{ 'pick.pieces' | translate: { count: row.pieces } }}
                </td>
                <td class="number">
                  @if (row.statusId === verified) {
                    <div class="buttons">
                      <button
                        matButton
                        type="button"
                        class="wide-only"
                        [disabled]="busy()"
                        (click)="leave(row)"
                      >
                        {{ 'pick.leave' | translate }}
                      </button>
                      <a matButton="tonal" [routerLink]="['/orders', row.code, 'pack']">
                        {{ 'pack.title' | translate }}
                      </a>
                    </div>
                  } @else {
                    <app-order-status [status]="row.statusId" />
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styleUrl: '../../../shared/details.scss',
  styles: `
    .buttons {
      justify-content: end;
    }
  `,
})
export class PickListPage {
  private readonly api = inject(OrdersApi);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);

  /** From the address. */
  readonly code = input.required<string>();

  protected readonly verified = OrderStatus.Verified;
  protected readonly data = resource({
    params: () => this.code(),
    loader: ({ params }) => this.api.pickList(params),
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly busy = signal(false);

  protected async leave({ code }: OrderLine) {
    const question = { text: 'pick.ask_leave', params: { code }, yes: 'pick.leave' };
    if (this.busy() || !(await firstValueFrom(this.confirm.ask(question)))) return;
    this.busy.set(true);
    try {
      await this.api.leavePickList(this.code(), code);
      this.messages.done('pick.done_leave', { code });
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
    this.data.reload();
  }
}

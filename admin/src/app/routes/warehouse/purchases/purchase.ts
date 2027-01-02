import { DatePipe } from '@angular/common';
import { Component, ElementRef, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { Records } from '@shared/record-dialog';
import { TakaPipe } from '@shared/taka.pipe';
import { firstValueFrom } from 'rxjs';
import { WarehouseApi } from '../warehouse.api';
import { PURCHASE_TYPES, PurchaseProgress, PurchaseStatus } from '../warehouse.models';
import { PurchaseStatusPill } from './purchase-status';
import { PurchaseSteps } from './purchase-steps';
import { LabelStep } from './label-step';
import { ReceiveStep } from './receive-step';
import { ShelfStep } from './shelf-step';
import { sumOf } from './quantities';

/** One purchase from the approval to the shelf. The forms of a step are there while something waits for it. */
@Component({
  selector: 'app-purchase',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
    LabelStep,
    LoadProblem,
    PurchaseStatusPill,
    PurchaseSteps,
    ReceiveStep,
    ShelfStep,
    TakaPipe,
  ],
  templateUrl: './purchase.html',
  styleUrl: '../../../shared/details.scss',
})
export class Purchase {
  private readonly api = inject(WarehouseApi);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(Confirm);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);

  /** From the address. */
  readonly code = input.required<string>();

  protected readonly data = resource({
    params: () => this.code(),
    loader: ({ params }) => this.api.purchase(params),
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly order = computed(() => (this.data.hasValue() ? this.data.value() : undefined));
  protected readonly busy = signal(false);

  /** What this user can do now. */
  protected readonly can = computed(() => {
    const order = this.order();
    if (!order) return null;
    const { Waiting, Approved, PartlyReceived } = PurchaseStatus;
    const is = (...any: PurchaseStatus[]) => any.includes(order.statusId);
    const approver = this.auth.can('purchase-orders.approve');
    const labels = sumOf(order.items, 'labels') > 0;
    const shelf = sumOf(order.items, 'shelf') > 0;
    return {
      approve: approver && is(Waiting),
      cancel: approver && is(Waiting, Approved),
      terms: this.auth.can('purchase-orders.edit') && order.statusId !== PurchaseStatus.Cancelled,
      receive: this.auth.can('purchase-orders.receive') && is(Approved, PartlyReceived),
      labels: this.auth.can('labels.manage') && labels,
      shelf: this.auth.can('stock.scan') && shelf,
    };
  });

  private readonly page = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected show(step: string) {
    this.page
      .querySelector(`#step-${step}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  protected readonly cancelled = PurchaseStatus.Cancelled;

  protected reload = () => this.data.reload();

  /** The vendor gives more time, or the goods turn out to be on consignment. */
  protected async changeTerms(order: PurchaseProgress) {
    const saved = await this.records.edit({
      title: 'purchase.type',
      fields: [
        {
          key: 'type',
          label: 'purchase.type',
          kind: 'choice',
          required: true,
          choices: PURCHASE_TYPES.map(value => ({ value, label: `purchase.type_${value}` })),
        },
        {
          key: 'payBy',
          label: 'purchase.pay_by',
          kind: 'day',
          when: x => x.type === 'Credit',
        },
      ],
      value: {
        type: PURCHASE_TYPES.includes(order.poType) ? order.poType : 'Cash',
        payBy: order.payBy ?? '',
      },
      save: x =>
        this.api.changeTerms(order.poCode, {
          type: x.type,
          payBy: (x.type === 'Credit' && x.payBy) || null,
        }),
    });
    if (!saved) return;
    this.messages.done('courier.saved');
    this.reload();
  }

  protected approve = () => this.decide('approve');
  protected cancel = () => this.decide('cancel');

  private async decide(what: 'approve' | 'cancel') {
    const params = { vendor: this.order()!.vendorName };
    const question = { text: `purchase.ask_${what}`, params, yes: `purchase.${what}` };
    if (this.busy() || !(await firstValueFrom(this.confirm.ask(question)))) return;
    this.busy.set(true);
    try {
      await this.api[what](this.code());
      this.messages.done(`purchase.done_${what}`);
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
    this.reload();
  }
}

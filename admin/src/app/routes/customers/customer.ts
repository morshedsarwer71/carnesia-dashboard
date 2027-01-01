import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { Records } from '@shared/record-dialog';
import { TakaPipe } from '@shared/taka.pipe';
import { OrderStatusPill } from '../orders/order-status';
import { CustomersApi, MARKS } from './customers.api';
import { PROFILE_FIELDS, toSave } from './profile-fields';

/** One customer: what they bought, owe and think. */
@Component({
  selector: 'app-customer',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
    LoadProblem,
    OrderStatusPill,
    TakaPipe,
  ],
  templateUrl: './customer.html',
  styleUrl: '../../shared/details.scss',
  styles: `
    .code {
      display: block;
      padding: 10px 0;
      color: inherit;
    }

    .row {
      padding: 10px 0;
      border-top: 1px solid var(--line);
    }

    .row p {
      margin: 0;
    }

    .head {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
    }
  `,
})
export class CustomerPage {
  private readonly api = inject(CustomersApi);
  private readonly auth = inject(AuthService);
  private readonly messages = inject(MessageService);
  private readonly records = inject(Records);

  /** From the address. */
  readonly id = input.required<string>();

  protected readonly data = resource({
    params: () => this.id(),
    loader: ({ params }) => this.api.one(params),
  });
  protected readonly problem = problemOfResource(this.data);
  protected readonly details = computed(() =>
    this.data.hasValue() ? this.data.value() : undefined
  );
  protected readonly marks = MARKS;
  protected readonly mayEdit = this.auth.can('customers.edit');
  protected readonly maySeeOrders = this.auth.can('orders.view');
  protected readonly maySeeBills = this.auth.can('pos.orders.view');
  protected readonly maySeeDues = this.auth.can('pos.view');

  protected async edit() {
    const { customer, address } = this.details()!;
    const saved = await this.records.edit({
      title: 'customer.edit',
      fields: PROFILE_FIELDS,
      value: {
        name: customer.name,
        phone: customer.phone ?? '',
        email: customer.email ?? '',
        address: address ?? '',
      },
      save: profile => this.api.change(customer.customerId, toSave(profile)),
    });
    if (saved) this.done('customer.saved');
  }

  protected async noteFeedback() {
    const orders = this.details()!.awaitingFeedback;
    const five = [5, 4, 3, 2, 1].map(value => ({ value, label: `customer.mark_${value}` }));
    const saved = await this.records.edit({
      title: 'customer.feedback_add',
      fields: [
        {
          key: 'orderCode',
          label: 'order.one',
          kind: 'choice',
          choices: orders.map(value => ({ value, name: value })),
        },
        ...MARKS.map(key => ({
          key,
          label: `customer.${key}`,
          kind: 'choice' as const,
          choices: five,
        })),
        { key: 'text', label: 'customer.feedback_text', kind: 'long', maxLength: 2000 },
      ],
      value: {
        orderCode: orders[0],
        delivery: 5,
        packaging: 5,
        productQuality: 5,
        customerSupport: 5,
        text: '',
      },
      save: feedback => this.api.noteFeedback(feedback),
    });
    if (saved) this.done('customer.feedback_saved');
  }

  private done(text: string) {
    this.messages.done(text);
    this.data.reload();
  }
}

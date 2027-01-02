import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { Records } from '@shared/record-dialog';
import { TakaPipe } from '@shared/taka.pipe';
import { firstValueFrom } from 'rxjs';
import { today } from '../reports/period';
import { PURCHASE_TYPES } from '../warehouse/warehouse.models';
import { AccountsApi, VendorPayment } from './accounts.api';

/** What one vendor delivered and got paid. */
@Component({
  selector: 'app-vendor-account',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
    LoadProblem,
    TakaPipe,
  ],
  template: `
    <div class="top">
      <a matButton routerLink="/accounts/vendors">
        <mat-icon svgIcon="arrow_back" />
        {{ 'money.vendors' | translate }}
      </a>
      @if (mayPay && account()) {
        <button matButton="filled" type="button" (click)="pay()">
          <mat-icon svgIcon="add" />
          {{ 'money.pay' | translate }}
        </button>
      }
    </div>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (account(); as all) {
      <section class="card">
        <h2>{{ all.balance.name }}</h2>
        <dl>
          <div>
            <dt>{{ (all.balance.owes < 0 ? 'money.advance' : 'money.owed') | translate }}</dt>
            <dd>
              <strong>{{ abs(all.balance.owes) | taka }}</strong>
            </dd>
          </div>
          @if (all.balance.due) {
            <div>
              <dt>{{ 'money.due' | translate }}</dt>
              <dd>
                <strong class="due">{{ all.balance.due | taka }}</strong>
              </dd>
            </div>
          }
          @if (all.balance.unsold) {
            <div>
              <dt>{{ 'money.unsold' | translate }}</dt>
              <dd>{{ all.balance.unsold | taka }}</dd>
            </div>
          }
          <div>
            <dt>{{ 'money.goods' | translate }}</dt>
            <dd>{{ all.balance.received | taka }}</dd>
          </div>
          <div>
            <dt>{{ 'money.returned' | translate }}</dt>
            <dd>{{ all.balance.returned | taka }}</dd>
          </div>
          <div>
            <dt>{{ 'money.paid' | translate }}</dt>
            <dd>{{ all.balance.paid | taka }}</dd>
          </div>
          @if (all.balance.phone) {
            <div>
              <dt>{{ 'vendor.phone' | translate }}</dt>
              <dd>
                <a [href]="'tel:' + all.balance.phone">{{ all.balance.phone }}</a>
              </dd>
            </div>
          }
          @if (all.bankAccount) {
            <div>
              <dt>{{ 'vendor.bank' | translate }}</dt>
              <dd>{{ all.bankAccount }}</dd>
            </div>
          }
        </dl>
      </section>

      <section class="card">
        <h2>{{ 'money.payments' | translate }}</h2>
        <div>
          @for (payment of all.payments; track payment.id) {
            <div class="piece">
              <div>
                <strong>{{ payment.amount | taka }}</strong>
                @if (payment.purchaseCode) {
                  · {{ payment.purchaseCode }}
                }
                <br />
                <span class="muted">
                  {{ payment.day | date: 'dd/MM/yyyy' }} · {{ payment.paidFrom }}
                  @if (payment.notedBy) {
                    · {{ payment.notedBy }}
                  }
                </span>
                @if (payment.note) {
                  <p>{{ payment.note }}</p>
                }
              </div>
              @if (mayPay) {
                <button
                  matIconButton
                  type="button"
                  [attr.aria-label]="'money.remove' | translate"
                  (click)="remove(payment)"
                >
                  <mat-icon svgIcon="delete" />
                </button>
              }
            </div>
          } @empty {
            <p class="muted">{{ 'money.no_payment' | translate }}</p>
          }
        </div>
      </section>

      @if (all.purchases.length) {
        <div class="table-box">
          <table class="table">
            <thead>
              <tr>
                <th>{{ 'purchase.one' | translate }}</th>
                <th class="number">{{ 'money.goods' | translate }}</th>
                <th class="wide-only number">{{ 'money.paid' | translate }}</th>
                <th class="number">{{ 'money.to_pay' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (purchase of all.purchases; track purchase.code) {
                <tr>
                  <td>
                    <strong>{{ purchase.code }}</strong>
                    <br />
                    <span class="muted">
                      {{ purchase.orderedAt | date: 'dd/MM/yyyy' }}
                      @if (types.includes(purchase.type)) {
                        · {{ 'purchase.type_' + purchase.type | translate }}
                      }
                    </span>
                    @if (purchase.payBy && purchase.open) {
                      <br />
                      <span [class]="purchase.payBy <= day ? 'due' : 'muted'">
                        {{ 'purchase.pay_by' | translate }}:
                        {{ purchase.payBy | date: 'dd/MM/yyyy' }}
                      </span>
                    }
                    @if (purchase.unsold) {
                      <br />
                      <span class="muted">
                        {{ 'money.unsold' | translate }}: {{ purchase.unsold | taka }}
                      </span>
                    }
                  </td>
                  <td class="number">{{ purchase.received | taka }}</td>
                  <td class="wide-only number">{{ purchase.paid | taka }}</td>
                  <td class="number">{{ purchase.open | taka }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @if (all.returns.length) {
        <section class="card">
          <h2>{{ 'vendor_return.title' | translate }}</h2>
          <div>
            @for (back of all.returns; track back.code) {
              <div class="piece">
                <span>
                  {{ back.code }}
                  <span class="muted">{{ back.day | date: 'dd/MM/yyyy' }}</span>
                </span>
                <span>{{ back.amount | taka }}</span>
              </div>
            }
          </div>
        </section>
      }
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styleUrl: '../../shared/details.scss',
  styles: `
    .due {
      color: var(--c3);
    }
  `,
})
export class VendorAccountPage {
  private readonly api = inject(AccountsApi);
  private readonly records = inject(Records);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);
  protected readonly mayPay = inject(AuthService).can('vendor-payments.edit');
  protected readonly abs = Math.abs;
  protected readonly types = PURCHASE_TYPES;
  protected readonly day = today();

  /** From the address. */
  readonly id = input.required<string>();

  protected readonly data = resource({
    params: () => this.id(),
    loader: ({ params }) => this.api.vendor(params),
  });
  protected readonly problem = problemOfResource(this.data);
  protected readonly account = computed(() =>
    this.data.hasValue() ? this.data.value() : undefined
  );

  protected async pay() {
    const { balance, purchases } = this.account()!;
    let choices;
    try {
      choices = await this.api.choices();
    } catch {
      // The interceptor has shown and logged the error.
      return;
    }
    // Names are kept with the payment, so a renamed bank does not change old ones.
    const names = (list: { name: string }[]) => list.map(x => ({ value: x.name, name: x.name }));
    if (!choices.banks.length || !choices.paymentMethods.length)
      return this.messages.done('money.lists_first');
    const saved = await this.records.edit({
      title: 'money.pay',
      fields: [
        { key: 'amount', label: 'money.amount', kind: 'number', required: true, min: 0.01 },
        { key: 'day', label: 'money.day', kind: 'day', required: true },
        {
          key: 'bank',
          label: 'money.bank_out',
          kind: 'choice',
          required: true,
          choices: names(choices.banks),
        },
        {
          key: 'method',
          label: 'money.method',
          kind: 'choice',
          required: true,
          choices: names(choices.paymentMethods),
        },
        { key: 'reference', label: 'pos.reference', maxLength: 50 },
        {
          key: 'purchaseCode',
          label: 'money.for_purchase',
          kind: 'choice',
          choices: [
            { value: '', label: 'money.for_account' },
            ...purchases.map(x => ({ value: x.code, name: x.code })),
          ],
        },
        { key: 'note', label: 'money.note', kind: 'long', maxLength: 500 },
      ],
      value: {
        amount: balance.owes > 0 ? balance.owes : null,
        day: today(),
        bank: choices.banks.length === 1 ? choices.banks[0].name : '',
        method: choices.paymentMethods.length === 1 ? choices.paymentMethods[0].name : '',
        reference: '',
        purchaseCode: '',
        note: '',
      },
      save: ({ bank, method, reference, ...rest }) =>
        this.api.payVendor(balance.id, {
          ...rest,
          paidFrom: [bank, method, reference].filter(Boolean).join(' · '),
        }),
    });
    if (saved) this.done('money.saved');
  }

  protected async remove(payment: VendorPayment) {
    const sure = await firstValueFrom(
      this.confirm.ask({
        text: 'money.ask_remove',
        params: { amount: payment.amount },
        yes: 'delete',
      })
    );
    if (!sure) return;
    try {
      await this.api.removePayment(this.account()!.balance.id, payment.id);
      this.done('money.removed');
    } catch {
      // The interceptor has shown and logged the error.
    }
  }

  private done(text: string) {
    this.messages.done(text);
    this.data.reload();
  }
}

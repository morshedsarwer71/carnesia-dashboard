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
import { TakaPipe } from '@shared/taka.pipe';
import { AccountsApi } from './accounts.api';
import { Receipts } from './receipts';

/** One settlement: how the money came, and for which orders or bills. */
@Component({
  selector: 'app-settlement',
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
      <a matButton routerLink="/accounts/settlements">
        <mat-icon svgIcon="arrow_back" />
        {{ 'money.settlements' | translate }}
      </a>
      @if (left() > 0) {
        <button matButton="filled" type="button" (click)="receive()">
          {{ 'money.take_rest' | translate }}
        </button>
      }
    </div>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (data.hasValue()) {
      @let all = data.value();
      <section class="card">
        <h2>
          {{ all.settlement.holderName }}
          <span class="muted">{{ all.settlement.code }}</span>
        </h2>
        <dl>
          <div>
            <dt>{{ 'money.total' | translate }}</dt>
            <dd>{{ all.settlement.total | taka }}</dd>
          </div>
          <div>
            <dt>{{ 'money.received' | translate }}</dt>
            <dd>{{ all.settlement.received | taka }}</dd>
          </div>
          <div>
            <dt>{{ 'money.charge' | translate }}</dt>
            <dd>{{ all.settlement.charge | taka }}</dd>
          </div>
          <div>
            <dt>{{ 'money.left' | translate }}</dt>
            <dd>{{ all.settlement.left | taka }}</dd>
          </div>
        </dl>
      </section>
      <section class="card">
        <h2>{{ 'money.receipts' | translate }}</h2>
        <div>
          @for (receipt of all.receipts; track receipt.id) {
            <div class="piece">
              <div>
                <strong>{{ receipt.received | taka }}</strong>
                @if (receipt.charge) {
                  <span>
                    · {{ receipt.chargeType || ('money.charge' | translate) }}
                    {{ receipt.charge | taka }}
                  </span>
                }
                <br />
                <span class="muted">
                  {{ receipt.day | date: 'dd/MM/yyyy' }} · {{ receipt.paymentMethod }} ·
                  {{ receipt.bank }}
                  @if (receipt.reference) {
                    · {{ receipt.reference }}
                  }
                  @if (receipt.notedBy) {
                    · {{ receipt.notedBy }}
                  }
                </span>
                @if (receipt.note) {
                  <p>{{ receipt.note }}</p>
                }
              </div>
            </div>
          }
        </div>
      </section>
      <div class="table-box">
        <table class="table">
          <thead>
            <tr>
              <th>{{ (isCourier() ? 'order.one' : 'bill.one') | translate }}</th>
              <th class="number">{{ 'money.amount' | translate }}</th>
            </tr>
          </thead>
          <tbody>
            @for (line of all.lines; track line.code) {
              <tr>
                <td>
                  @if (mayOpen()) {
                    <a
                      class="bin"
                      [routerLink]="[isCourier() ? '/orders' : '/pos/bills', line.code]"
                    >
                      {{ line.code }}
                    </a>
                  } @else {
                    {{ line.code }}
                  }
                </td>
                <td class="number">{{ line.amount | taka }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styleUrl: '../../shared/details.scss',
})
export class Settlement {
  private readonly api = inject(AccountsApi);
  private readonly auth = inject(AuthService);
  private readonly receipts = inject(Receipts);
  private readonly messages = inject(MessageService);

  /** From the address. */
  readonly code = input.required<string>();

  protected readonly data = resource({
    params: () => this.code(),
    loader: ({ params }) => this.api.settlement(params),
  });
  protected readonly problem = problemOfResource(this.data);
  private readonly settlement = computed(() =>
    this.data.hasValue() ? this.data.value().settlement : undefined
  );
  protected readonly left = computed(() => this.settlement()?.left ?? 0);
  protected readonly isCourier = computed(() => this.settlement()?.source === 'Couriers');
  protected readonly mayOpen = computed(() =>
    this.auth.can(this.isCourier() ? 'orders.view' : 'pos.orders.view')
  );

  protected async receive() {
    const saved = await this.receipts.ask('money.take_rest', this.left(), x =>
      this.api.addReceipt(this.code(), x)
    );
    if (!saved) return;
    this.messages.done('money.saved');
    this.data.reload();
  }
}

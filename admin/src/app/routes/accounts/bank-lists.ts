import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { Records } from '@shared/record-dialog';
import { AccountsApi, Bank, Choice, NameList } from './accounts.api';

/** What is chosen from when money is noted: bank accounts, ways to pay, and kinds of charges. */
@Component({
  selector: 'app-bank-lists',
  imports: [MatButtonModule, MatIconModule, TranslatePipe, LoadProblem],
  template: `
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="all.reload()" />
    } @else if (all.hasValue()) {
      <section class="card">
        <div class="top">
          <h2>{{ 'money.accounts' | translate }}</h2>
          <button matButton="outlined" type="button" (click)="editBank(null)">
            <mat-icon svgIcon="add" />
            {{ 'money.add_bank' | translate }}
          </button>
        </div>
        <p class="muted">{{ 'money.accounts_hint' | translate }}</p>
        <div>
          @for (bank of all.value().banks; track bank.id) {
            <div class="piece">
              <div>
                <strong>{{ bank.name }}</strong>
                <br />
                <span class="muted">
                  {{ bank.accountNumber }}
                  @if (bank.address) {
                    · {{ bank.address }}
                  }
                </span>
              </div>
              <button matButton type="button" (click)="editBank(bank)">
                {{ 'courier.change' | translate }}
              </button>
            </div>
          }
        </div>
      </section>
      @for (list of lists(); track list.path) {
        <section class="card">
          <div class="top">
            <h2>{{ list.name | translate }}</h2>
            <button
              matButton="outlined"
              type="button"
              (click)="editName(list.path, list.add, null)"
            >
              <mat-icon svgIcon="add" />
              {{ list.add | translate }}
            </button>
          </div>
          <p class="muted">{{ list.hint | translate }}</p>
          <div>
            @for (row of list.rows; track row.id) {
              <div class="piece">
                <span>{{ row.name }}</span>
                <button
                  matButton
                  type="button"
                  (click)="editName(list.path, 'courier.change', row)"
                >
                  {{ 'courier.change' | translate }}
                </button>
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
})
export class BankLists {
  private readonly api = inject(AccountsApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);

  protected readonly all = resource({
    loader: async () => {
      const [banks, choices] = await Promise.all([this.api.banks(), this.api.choices()]);
      return { ...choices, banks };
    },
  });
  protected readonly problem = problemOfResource(this.all);
  protected readonly lists = computed(() => {
    if (!this.all.hasValue()) return [];
    const { paymentMethods, chargeTypes } = this.all.value();
    return [
      {
        path: 'payment-methods' as const,
        name: 'money.methods',
        hint: 'money.methods_hint',
        add: 'money.add_method',
        rows: paymentMethods,
      },
      {
        path: 'charge-types' as const,
        name: 'money.charge_types',
        hint: 'money.charge_types_hint',
        add: 'money.add_charge_type',
        rows: chargeTypes,
      },
    ];
  });

  protected async editBank(bank: Bank | null) {
    const saved = await this.records.edit({
      title: bank ? 'money.edit_bank' : 'money.add_bank',
      fields: [
        { key: 'name', label: 'money.bank_name', required: true, maxLength: 150 },
        { key: 'accountNumber', label: 'money.account_number', required: true, maxLength: 50 },
        { key: 'address', label: 'money.branch', maxLength: 300 },
        { key: 'phone', label: 'order.phone', maxLength: 20 },
      ],
      value: {
        name: bank?.name ?? '',
        accountNumber: bank?.accountNumber ?? '',
        address: bank?.address ?? '',
        phone: bank?.phone ?? '',
      },
      save: x => this.api.saveBank(bank?.id ?? null, x),
    });
    if (saved) this.done();
  }

  protected async editName(list: NameList, title: string, row: Choice | null) {
    const saved = await this.records.edit({
      title,
      fields: [{ key: 'name', label: 'vendor.name', required: true, maxLength: 100 }],
      value: { name: row?.name ?? '' },
      save: x => this.api.saveName(list, row?.id ?? null, x.name),
    });
    if (saved) this.done();
  }

  private done() {
    this.messages.done('courier.saved');
    this.all.reload();
  }
}

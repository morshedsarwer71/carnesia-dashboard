import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { MerchantBills } from '@shared/merchant-plan';
import { Records } from '@shared/record-dialog';
import { BillActions } from './bill-actions';
import { MasterApi } from './master.api';

/** "2027-01" for the month before the one that this day is in, in Bangladesh. */
export function lastMonth(now = new Date()) {
  const here = new Date(now.getTime() + 6 * 3_600_000);
  return new Date(Date.UTC(here.getUTCFullYear(), here.getUTCMonth() - 1))
    .toISOString()
    .slice(0, 7);
}

/** The last twelve months that are over, newest first. */
const monthsOver = () =>
  Array.from({ length: 12 }, (_, back) => {
    const [year, month] = lastMonth().split('-').map(Number);
    return new Date(Date.UTC(year, month - 1 - back)).toISOString().slice(0, 7);
  });

/** What the merchants owe for the use of the system. */
@Component({
  selector: 'app-bill-list',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule,
    TranslatePipe,
    LoadProblem,
    MerchantBills,
  ],
  template: `
    <div class="toolbar">
      <mat-slide-toggle [checked]="unpaid()" (change)="unpaid.set($event.checked)">
        {{ 'master.only_unpaid' | translate }}
      </mat-slide-toggle>
      <span class="fill"></span>
      <button matButton="filled" type="button" (click)="make()">
        <mat-icon svgIcon="add" />
        {{ 'master.make_bills' | translate }}
      </button>
    </div>

    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="list.reload()" />
    } @else if (shown(); as rows) {
      @if (rows.length) {
        <app-merchant-bills
          [withNames]="true"
          [mayChange]="true"
          [bills]="rows"
          (pay)="done(bills.pay($event))"
          (unpay)="done(bills.unpay($event))"
          (remove)="done(bills.remove($event))"
        />
      } @else {
        <div class="empty">
          <mat-icon svgIcon="receipt_long" />
          <p>{{ 'master.no_bills' | translate }}</p>
        </div>
      }
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
})
export class BillListPage {
  private readonly api = inject(MasterApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);
  protected readonly bills = inject(BillActions);

  protected readonly unpaid = signal(true);
  protected readonly list = this.api.bills(computed(() => ({ unpaid: this.unpaid() })));
  protected readonly problem = problemOfResource(this.list);
  protected readonly shown = computed(() => (this.list.hasValue() ? this.list.value() : null));

  protected async make() {
    let count = 0;
    const saved = await this.records.edit({
      title: 'master.make_bills',
      fields: [
        {
          key: 'month',
          label: 'plan.month',
          kind: 'choice',
          hint: 'master.make_hint',
          choices: monthsOver().map(value => ({
            value,
            name: value.split('-').reverse().join('/'),
          })),
        },
      ],
      value: { month: lastMonth() },
      save: async x => (count = await this.api.makeBills(x.month)),
    });
    if (!saved) return;
    this.messages.done(count ? 'master.made' : 'master.made_none', { count });
    this.list.reload();
  }

  protected async done(work: Promise<boolean>) {
    if (!(await work)) return;
    this.messages.done('courier.saved');
    this.list.reload();
  }
}

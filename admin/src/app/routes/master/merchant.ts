import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { MerchantBills, MerchantState, PlanTable } from '@shared/merchant-plan';
import { Records } from '@shared/record-dialog';
import { BillActions } from './bill-actions';
import { MasterApi, MerchantDetails, MerchantTerms } from './master.api';
import { STATE_COLORS } from './state-colors';
import { MODULES_FIELD, TermValues, feeFields, feesOfForm, feesToForm } from './terms';

@Component({
  selector: 'app-merchant',
  imports: [DatePipe, MatButtonModule, TranslatePipe, LoadProblem, PlanTable, MerchantBills],
  template: `
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="info.reload()" />
    } @else if (shown(); as now) {
      <section class="card">
        <div class="top">
          <div class="head">
            <h2>{{ now.name }}</h2>
            <span class="pill" [style.--k]="colors[now.state]">
              {{ 'master.state_' + now.state | translate }}
            </span>
          </div>
          <div class="buttons">
            @if (now.state !== 'active') {
              <button matButton="filled" type="button" (click)="turn(now, 'active')">
                {{ (now.state === 'waiting' ? 'master.approve' : 'master.turn_on') | translate }}
              </button>
            }
            <button matButton="outlined" type="button" (click)="edit(now)">
              {{ 'master.edit' | translate }}
            </button>
          </div>
        </div>
        <dl>
          <div>
            <dt>{{ 'login.shop' | translate }}</dt>
            <dd>{{ now.code }}</dd>
          </div>
          <div>
            <dt>{{ 'sign_up.owner_name' | translate }}</dt>
            <dd>{{ now.ownerName || '–' }}</dd>
          </div>
          <div>
            <dt>{{ 'sign_up.phone' | translate }}</dt>
            <dd>{{ now.phone || '–' }}</dd>
          </div>
          <div>
            <dt>{{ 'shop_info.email' | translate }}</dt>
            <dd>{{ now.email || '–' }}</dd>
          </div>
          <div>
            <dt>{{ 'shop_info.since' | translate }}</dt>
            <dd>{{ now.createdAt | date: 'dd/MM/yyyy' }}</dd>
          </div>
          <div>
            <dt>{{ 'master.domain' | translate }}</dt>
            <dd>{{ now.domain || '–' }}</dd>
          </div>
          <div>
            <dt>{{ 'plan.free_until' | translate }}</dt>
            <dd>{{ (now.freeUntil | date: 'dd/MM/yyyy') || '–' }}</dd>
          </div>
          <div>
            <dt>{{ 'master.fees' | translate }}</dt>
            <dd>{{ (now.hasOwnFees ? 'master.own_fees' : 'master.usual_fees') | translate }}</dd>
          </div>
        </dl>
        @if (now.note) {
          <p class="note">{{ now.note }}</p>
        }
      </section>

      <app-plan-table [modules]="now.modules" [fees]="now.fees" [usage]="now.usage" />

      @if (now.bills.length) {
        <h2>{{ 'master.bills' | translate }}</h2>
        <app-merchant-bills
          [mayChange]="true"
          [bills]="now.bills"
          (pay)="done(bills.pay($event))"
          (unpay)="done(bills.unpay($event))"
          (remove)="done(bills.remove($event))"
        />
      }
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styleUrl: '../../shared/details.scss',
  styles: `
    app-plan-table {
      margin: 16px 0;
    }

    .note {
      margin-top: 14px;
      white-space: pre-line;
    }
  `,
})
export class MerchantPage {
  private readonly api = inject(MasterApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);
  protected readonly bills = inject(BillActions);

  readonly id = input.required<string>();
  protected readonly colors = STATE_COLORS;
  protected readonly info = this.api.merchant(this.id);
  protected readonly problem = problemOfResource(this.info);
  protected readonly shown = computed(() => (this.info.hasValue() ? this.info.value() : null));

  protected turn(now: MerchantDetails, state: MerchantState) {
    const { modules, freeUntil, note, domain } = now;
    const fees = now.hasOwnFees ? now.fees : null;
    return this.done(
      this.api.change(now.id, { state, modules, fees, freeUntil, note, domain }).then(
        () => true,
        () => false
      )
    );
  }

  protected edit(now: MerchantDetails) {
    const value: TermValues = {
      state: now.state,
      modules: now.modules,
      freeUntil: now.freeUntil ?? '',
      note: now.note ?? '',
      domain: now.domain ?? '',
      ownFees: now.hasOwnFees,
      ...feesToForm(now.fees),
    };
    return this.done(
      this.records.edit<TermValues>({
        title: 'master.edit',
        fields: [
          {
            key: 'state',
            label: 'master.state',
            kind: 'choice',
            choices: ['waiting', 'active', 'off'].map(x => ({
              value: x,
              label: `master.state_${x}`,
            })),
          },
          MODULES_FIELD,
          { key: 'freeUntil', label: 'plan.free_until', kind: 'day' },
          { key: 'ownFees', label: 'master.own_fees', kind: 'switch' },
          ...feeFields(x => !!x['ownFees']),
          { key: 'domain', label: 'master.domain', hint: 'master.domain_hint', maxLength: 200 },
          { key: 'note', label: 'master.note', kind: 'long', maxLength: 1000 },
        ],
        value,
        save: x =>
          this.api.change(now.id, {
            state: x['state'] as MerchantState,
            modules: x.modules,
            fees: x['ownFees'] ? feesOfForm(x) : null,
            freeUntil: (x['freeUntil'] as string) || null,
            note: (x['note'] as string) || null,
            domain: (x['domain'] as string) || null,
          } satisfies MerchantTerms),
      })
    );
  }

  protected async done(work: Promise<boolean>) {
    if (!(await work)) return;
    this.messages.done('courier.saved');
    this.info.reload();
  }
}

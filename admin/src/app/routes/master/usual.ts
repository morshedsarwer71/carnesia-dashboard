import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { PlanTable } from '@shared/merchant-plan';
import { Records } from '@shared/record-dialog';
import { MasterApi, UsualTerms } from './master.api';
import { MODULES_FIELD, TermValues, feeFields, feesOfForm, feesToForm } from './terms';

/** How new shops begin, and the prices for all with whom nothing else was agreed. */
@Component({
  selector: 'app-usual-terms',
  imports: [MatButtonModule, TranslatePipe, LoadProblem, PlanTable],
  template: `
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="info.reload()" />
    } @else if (shown(); as now) {
      <section class="card">
        <div class="top">
          <h2>{{ 'master.new_shops' | translate }}</h2>
          <button matButton="outlined" type="button" (click)="edit(now)">
            {{ 'master.edit' | translate }}
          </button>
        </div>
        <dl>
          <div>
            <dt>{{ 'master.opening' | translate }}</dt>
            <dd>{{ (now.selfApprove ? 'master.opens_now' : 'master.opens_later') | translate }}</dd>
          </div>
          <div>
            <dt>{{ 'master.free_days' | translate }}</dt>
            <dd>{{ now.freeDays }}</dd>
          </div>
        </dl>
      </section>
      <app-plan-table [modules]="now.modules" [fees]="now.fees" [usage]="[]" />
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styleUrl: '../../shared/details.scss',
  styles: `
    app-plan-table {
      margin: 16px 0;
    }
  `,
})
export class UsualTermsPage {
  private readonly api = inject(MasterApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);

  protected readonly info = this.api.usual();
  protected readonly problem = problemOfResource(this.info);
  protected readonly shown = computed(() => (this.info.hasValue() ? this.info.value() : null));

  protected async edit(now: UsualTerms) {
    const saved = await this.records.edit<TermValues>({
      title: 'master.terms',
      fields: [
        { key: 'selfApprove', label: 'master.opens_now', kind: 'switch' },
        MODULES_FIELD,
        { key: 'freeDays', label: 'master.free_days', kind: 'number', min: 0, max: 3650 },
        ...feeFields(),
      ],
      value: {
        selfApprove: now.selfApprove,
        modules: now.modules,
        freeDays: now.freeDays,
        ...feesToForm(now.fees),
      },
      save: x =>
        this.api.changeUsual({
          selfApprove: !!x['selfApprove'],
          modules: x.modules,
          freeDays: Number(x['freeDays']) || 0,
          fees: feesOfForm(x),
        }),
    });
    if (!saved) return;
    this.messages.done('courier.saved');
    this.info.reload();
  }
}

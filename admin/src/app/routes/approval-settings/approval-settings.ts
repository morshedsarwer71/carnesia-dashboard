import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Approvals, ApprovalStep, AutomaticSteps, STEPS } from '@shared/approvals';
import { LoadProblem } from '@shared/load-problem';
import { ArrivalShelfForm } from './arrival-shelf-form';
import { PurchaseRuleForm } from './purchase-rule-form';

const all = (on: boolean) => Object.fromEntries(STEPS.map(x => [x, on])) as AutomaticSteps;

/** The merchant's super admin decides which steps need a second person. */
@Component({
  selector: 'app-approval-settings',
  imports: [
    MatButtonModule,
    MatSlideToggleModule,
    TranslatePipe,
    ArrivalShelfForm,
    PurchaseRuleForm,
    LoadProblem,
  ],
  template: `
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (steps(); as now) {
      <section class="card">
        <p class="muted">{{ 'approval.about' | translate }}</p>
        <div class="presets">
          <button matButton="outlined" type="button" (click)="steps.set(all(true))">
            {{ 'approval.small' | translate }}
          </button>
          <button matButton="outlined" type="button" (click)="steps.set(all(false))">
            {{ 'approval.large' | translate }}
          </button>
        </div>
        @for (step of order; track step) {
          <div class="step">
            <mat-slide-toggle [checked]="now[step]" (change)="change(step, $event.checked)">
              <strong>{{ 'approval.' + step | translate }}</strong>
            </mat-slide-toggle>
            <p class="muted">
              {{ 'approval.' + step + (now[step] ? '_auto' : '_asks') | translate }}
            </p>
          </div>
        }
        <div>
          <button
            matButton="filled"
            type="button"
            [disabled]="busy() || !changed()"
            (click)="save()"
          >
            {{ (busy() ? 'form.saving' : 'form.save') | translate }}
          </button>
        </div>
      </section>
      <app-arrival-shelf-form class="card" />
      <app-purchase-rule-form class="card" />
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styles: `
    section,
    app-arrival-shelf-form,
    app-purchase-rule-form {
      max-width: 720px;
    }

    p {
      margin: 0;
    }

    .presets {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    strong {
      margin-left: 8px;
    }

    .step {
      padding-top: 12px;
      border-top: 1px solid var(--line);

      p {
        margin-top: 4px;
      }
    }
  `,
})
export class ApprovalSettings {
  private readonly api = inject(Approvals);
  private readonly messages = inject(MessageService);
  protected readonly order = STEPS;
  protected readonly all = all;

  protected readonly data = resource({ loader: this.api.read });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  private readonly saved = linkedSignal(() => (this.data.hasValue() ? this.data.value() : null));
  protected readonly steps = linkedSignal(() => this.saved());
  protected readonly changed = computed(() =>
    STEPS.some(x => this.steps()?.[x] !== this.saved()?.[x])
  );
  protected readonly busy = signal(false);

  protected change(step: ApprovalStep, on: boolean) {
    this.steps.update(now => now && { ...now, [step]: on });
  }

  hasChanges = () => this.changed();

  protected async save() {
    const steps = this.steps();
    if (this.busy() || !steps) return;
    this.busy.set(true);
    try {
      await this.api.save(steps);
      this.saved.set(steps);
      this.messages.done('approval.saved');
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
  }
}

import { Component, inject, resource, signal } from '@angular/core';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { WarehouseApi } from '../warehouse/warehouse.api';

/** Whether a discount on a whole delivery makes its products cheaper. */
@Component({
  selector: 'app-purchase-rule-form',
  imports: [MatSlideToggleModule, TranslatePipe, LoadProblem],
  template: `
    <h2>{{ 'receive.discount' | translate }}</h2>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (data.hasValue()) {
      @let on = data.value().spreadDiscount;
      <mat-slide-toggle [checked]="on" [disabled]="busy()" (change)="change($event.checked)">
        {{ 'receive.spread' | translate }}
      </mat-slide-toggle>
      <p class="muted">{{ (on ? 'receive.spread_on' : 'receive.spread_off') | translate }}</p>
    }
  `,
  styles: `
    h2,
    p {
      margin: 0;
    }
  `,
})
export class PurchaseRuleForm {
  private readonly api = inject(WarehouseApi);
  private readonly messages = inject(MessageService);

  protected readonly data = resource({ loader: this.api.purchaseRules });
  protected readonly problem = problemOfResource(this.data);
  protected readonly busy = signal(false);

  protected async change(spreadDiscount: boolean) {
    this.busy.set(true);
    try {
      await this.api.changePurchaseRules({ spreadDiscount });
      this.messages.done('courier.saved');
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.data.reload();
    this.busy.set(false);
  }
}

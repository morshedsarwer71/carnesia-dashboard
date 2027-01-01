import { Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PurchaseStatus } from '../warehouse.models';

const COLORS: Record<PurchaseStatus, string> = {
  [PurchaseStatus.Waiting]: '--c2',
  [PurchaseStatus.Cancelled]: '--c3',
  [PurchaseStatus.Approved]: '--c1',
  [PurchaseStatus.PartlyReceived]: '--c2',
  [PurchaseStatus.Received]: '--c4',
};

/** What the old panel can still set beside these has no name here. */
@Component({
  selector: 'app-purchase-status',
  imports: [TranslatePipe],
  template: `
    <span class="pill" [style.--k]="'var(' + (colors[status()] ?? '--mut') + ')'">
      {{ 'purchase.status_' + (colors[status()] ? status() : 'other') | translate }}
    </span>
  `,
})
export class PurchaseStatusPill {
  readonly status = input.required<PurchaseStatus>();
  protected readonly colors = COLORS;
}

import { Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { BillStatus } from '../pos.models';

const COLORS: Record<BillStatus, string> = {
  [BillStatus.Sold]: '--c4',
  [BillStatus.PartlyReturned]: '--c2',
  [BillStatus.Returned]: '--c3',
};

@Component({
  selector: 'app-bill-status',
  imports: [TranslatePipe],
  template: `
    <span class="pill" [style.--k]="'var(' + (colors[status()] ?? '--mut') + ')'">
      {{ 'bill.status_' + (colors[status()] ? status() : 'other') | translate }}
    </span>
  `,
})
export class BillStatusPill {
  readonly status = input.required<BillStatus>();
  protected readonly colors = COLORS;
}

import { Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { TransferStatus } from '../warehouse.models';

const COLORS: Record<TransferStatus, string> = {
  [TransferStatus.Open]: '--c2',
  [TransferStatus.Picking]: '--c2',
  [TransferStatus.OnTheWay]: '--c1',
  [TransferStatus.PartlyReceived]: '--c2',
  [TransferStatus.Received]: '--c4',
  [TransferStatus.Cancelled]: '--c3',
};

@Component({
  selector: 'app-transfer-status',
  imports: [TranslatePipe],
  template: `
    <span class="pill" [style.--k]="'var(' + (colors[status()] ?? '--mut') + ')'">
      {{ 'transfer.status_' + (colors[status()] ? status() : 'other') | translate }}
    </span>
  `,
})
export class TransferStatusPill {
  readonly status = input.required<TransferStatus>();
  protected readonly colors = COLORS;
}

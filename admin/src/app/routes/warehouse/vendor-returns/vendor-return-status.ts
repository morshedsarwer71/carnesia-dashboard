import { Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { VendorReturnStatus } from '../warehouse.models';

const COLORS: Record<VendorReturnStatus, string> = {
  [VendorReturnStatus.Open]: '--c2',
  [VendorReturnStatus.HandedOver]: '--c4',
  [VendorReturnStatus.Cancelled]: '--c3',
};

@Component({
  selector: 'app-vendor-return-status',
  imports: [TranslatePipe],
  template: `
    <span class="pill" [style.--k]="'var(' + (colors[status()] ?? '--mut') + ')'">
      {{ 'vendor_return.status_' + (colors[status()] ? status() : 'other') | translate }}
    </span>
  `,
})
export class VendorReturnStatusPill {
  readonly status = input.required<VendorReturnStatus>();
  protected readonly colors = COLORS;
}

import { DatePipe } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Records } from '@shared/record-dialog';
import { WarehouseApi } from '../warehouse.api';

/** The expiry date of goods that came together. It can be put right when it was typed wrongly. */
@Component({
  selector: 'app-expiry-date',
  imports: [DatePipe, MatButtonModule, TranslatePipe],
  template: `
    {{ date() ? (date() | date: 'dd/MM/yyyy') : '–' }}
    @if (mayChange) {
      <button matButton type="button" (click)="change()">{{ 'label.change' | translate }}</button>
    }
  `,
})
export class ExpiryDate {
  private readonly api = inject(WarehouseApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);
  protected readonly mayChange = inject(AuthService).can('labels.manage');

  readonly date = input.required<string | null>();
  readonly lotId = input.required<number>();
  readonly changed = output();

  protected async change() {
    const saved = await this.records.edit({
      title: 'label.expiry',
      fields: [{ key: 'day', label: 'label.expiry', hint: 'label.expiry_hint', kind: 'day' }],
      value: { day: this.date()?.slice(0, 10) ?? '' },
      save: ({ day }) => this.api.changeExpiry(this.lotId(), day || null),
    });
    if (!saved) return;
    this.messages.done('promo.saved');
    this.changed.emit();
  }
}

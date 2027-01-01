import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { barcode } from '@shared/code128';
import { LoadProblem } from '@shared/load-problem';
import { PrintSettingsApi, ShopHead } from '@shared/print-settings';
import { TakaPipe } from '@shared/taka.pipe';
import { linesOf } from '../money';
import { PosApi } from '../pos.api';

/** The receipt of the counter, for a roll of 80 mm. */
@Component({
  selector: 'app-receipt',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
    LoadProblem,
    ShopHead,
    TakaPipe,
  ],
  templateUrl: './receipt.html',
  styleUrl: './receipt.scss',
})
export class Receipt {
  private readonly api = inject(PosApi);
  private readonly settings = inject(PrintSettingsApi);
  private readonly messages = inject(MessageService);

  /** From the address. */
  readonly code = input.required<string>();

  protected readonly data = resource({
    params: () => this.code(),
    loader: async ({ params }) => {
      const [shop, bill] = await Promise.all([this.settings.read(), this.api.bill(params)]);
      const lines = linesOf(bill.items.filter(x => !x.isCombo));
      return { shop, bill, lines, bars: barcode(bill.code) };
    },
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });

  protected print() {
    window.print();
  }
}

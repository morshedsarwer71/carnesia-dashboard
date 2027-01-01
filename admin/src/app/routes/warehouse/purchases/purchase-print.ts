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
import { WarehouseApi } from '../warehouse.api';

/** A purchase on paper, for the vendor or for whoever counts the goods. */
@Component({
  selector: 'app-purchase-print',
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
  templateUrl: './purchase-print.html',
  styleUrl: '../../orders/invoices/invoices.scss',
})
export class PurchasePrint {
  private readonly api = inject(WarehouseApi);
  private readonly settings = inject(PrintSettingsApi);
  private readonly messages = inject(MessageService);

  /** From the address. */
  readonly code = input.required<string>();

  protected readonly data = resource({
    params: () => this.code(),
    loader: async ({ params }) => {
      const [shop, order] = await Promise.all([this.settings.read(), this.api.purchase(params)]);
      return { shop, order, bars: barcode(order.poCode) };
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

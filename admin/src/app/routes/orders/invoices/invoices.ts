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
import { OrdersApi } from '../orders.api';

/** The invoice of one order, or of every order on a pick list, each on its own sheet. */
@Component({
  selector: 'app-invoices',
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
  templateUrl: './invoices.html',
  styleUrl: './invoices.scss',
})
export class Invoices {
  private readonly api = inject(OrdersApi);
  private readonly settings = inject(PrintSettingsApi);
  private readonly messages = inject(MessageService);

  /** From the address: `order` or `pick-list`, and its number. */
  readonly kind = input.required<string>();
  readonly code = input.required<string>();

  protected readonly backTo = computed(() =>
    this.kind() === 'order' ? ['/orders', this.code()] : ['/orders/pick-lists', this.code()]
  );
  protected readonly data = resource({
    params: () => ({ kind: this.kind(), code: this.code() }),
    loader: async ({ params: { kind, code } }) => {
      const [shop, invoices] = await Promise.all([
        this.settings.read(),
        kind === 'order' ? this.api.invoice(code).then(x => [x]) : this.api.invoicesOf(code),
      ]);
      return { shop, invoices };
    },
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly invoices = computed(() =>
    // The API answers nothing for an order that does not exist.
    (this.data.hasValue() ? this.data.value().invoices : [])
      .filter(x => x)
      .map(x => ({ ...x, bars: barcode(x.trnCode) }))
  );

  protected readonly shop = computed(() => this.data.value()!.shop);

  protected print() {
    window.print();
  }
}

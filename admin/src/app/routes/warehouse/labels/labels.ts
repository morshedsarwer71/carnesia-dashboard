import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { barcode } from '@shared/code128';
import { LoadProblem } from '@shared/load-problem';
import { WarehouseApi } from '../warehouse.api';

/** The labels of a purchase, or of what lies on the shelves, two side by side on a roll that is 3.5 inches wide. */
@Component({
  selector: 'app-labels',
  imports: [
    MatButtonModule,
    MatCheckboxModule,
    MatIconModule,
    RouterLink,
    TranslatePipe,
    LoadProblem,
  ],
  templateUrl: './labels.html',
  styleUrl: './labels.scss',
})
export class Labels {
  private readonly api = inject(WarehouseApi);
  private readonly messages = inject(MessageService);

  /** From the address: the purchase. */
  readonly code = input<string>();
  /** From the address, instead of a purchase: the product whose stock gets new labels. */
  readonly product = input<string>();
  /** From the address: only these label sets, such as 12,13. */
  readonly sets = input<string>();

  protected readonly data = resource({
    params: () => ({ code: this.code(), sets: this.sets(), product: this.product() }),
    loader: ({ params: { code, sets, product } }) =>
      product
        ? this.api.labelsOfStock(product)
        : sets
          ? Promise.all(sets.split(',').map(x => this.api.labelSet(Number(x))))
          : this.api.labelsOf(code!),
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly labels = computed(() =>
    (this.data.hasValue() ? this.data.value() : []).flatMap(set =>
      set.uid.map(({ uidCode }) => {
        const number = set.code ?? uidCode;
        return { ...set, uidCode, number, ...barcode(number) };
      })
    )
  );
  /** In the order in which they are printed, such as "A-1 (6), B-2 (3)". */
  protected readonly shelves = computed(() =>
    (this.data.hasValue() ? this.data.value() : [])
      .map(x => `${x.shelf} (${x.uid.length})`)
      .join(', ')
  );
  protected readonly withImporter = signal(false);

  protected print() {
    window.print();
  }
}

import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { WarehouseApi } from '../warehouse.api';
import { code128 } from './code128';

/** The labels of a purchase, two side by side on a roll that is 3.5 inches wide. */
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
  readonly code = input.required<string>();
  /** From the address: only these label sets, such as 12,13. */
  readonly sets = input<string>();

  protected readonly data = resource({
    params: () => ({ code: this.code(), sets: this.sets() }),
    loader: ({ params: { code, sets } }) =>
      sets
        ? Promise.all(sets.split(',').map(x => this.api.labelSet(Number(x))))
        : this.api.labelsOf(code),
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly labels = computed(() =>
    (this.data.hasValue() ? this.data.value() : []).flatMap(set =>
      set.uid.map(({ uidCode }) => ({ ...set, number: uidCode, ...draw(uidCode) }))
    )
  );
  protected readonly withImporter = signal(false);

  protected print() {
    window.print();
  }
}

/** One path for all bars, one unit high. */
function draw(text: string) {
  const { bars, width } = code128(text);
  return { width, path: bars.map(([x, w]) => `M${x} 0h${w}v1h-${w}z`).join('') };
}

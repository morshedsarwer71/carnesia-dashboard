import {
  Component,
  computed,
  inject,
  input,
  numberAttribute,
  resource,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { firstValueFrom } from 'rxjs';
import { ScanBox } from '@shared/scan-box';
import { WarehouseApi } from '../warehouse.api';

/** One shelf of a stock count: scan what lies on it, then say that this is all. */
@Component({
  selector: 'app-count-bin',
  imports: [RouterLink, MatButtonModule, MatIconModule, TranslatePipe, LoadProblem, ScanBox],
  template: `
    <div class="top">
      <a matButton [routerLink]="['/warehouse/counts', code()]">
        <mat-icon svgIcon="arrow_back" />
        {{ 'count.all_bins' | translate }}
      </a>
    </div>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (bin(); as bin) {
      <section class="card">
        <div class="head">
          <h2>{{ bin.binName }}</h2>
          <strong>{{ bin.found }} / {{ bin.expected }}</strong>
        </div>
        @if (bin.isDone) {
          <p class="muted">{{ 'count.is_done' | translate }}</p>
        } @else {
          <app-scan-box [work]="scan" />
          <div class="buttons">
            <button matButton="filled" type="button" [disabled]="busy()" (click)="finish()">
              {{ 'count.finish' | translate }}
            </button>
          </div>
        }
      </section>
      <div class="table-box">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'product.product' | translate }}</th>
              <th class="number">{{ 'count.expected' | translate }}</th>
              <th class="number">{{ 'count.found' | translate }}</th>
            </tr>
          </thead>
          <tbody>
            @for (product of bin.products; track product.productCode) {
              <tr>
                <td>
                  {{ product.productName }}
                  <span class="muted sku">{{ product.sku }}</span>
                </td>
                <td class="number">{{ product.expected }}</td>
                <td class="number">{{ product.found }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styleUrl: '../../../shared/details.scss',
})
export class CountBin {
  private readonly api = inject(WarehouseApi);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);

  /** From the address. */
  readonly code = input.required<string>();
  readonly binId = input.required({ transform: numberAttribute });

  protected readonly data = resource({
    params: () => ({ code: this.code(), binId: this.binId() }),
    loader: ({ params }) => this.api.countedBin(params.code, params.binId),
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly bin = computed(() => (this.data.hasValue() ? this.data.value() : undefined));
  protected readonly busy = signal(false);

  protected readonly scan = async (code: string, quantity: number) => {
    const again = await this.api.countScanned(this.code(), this.binId(), { code, quantity });
    this.data.reload();
    const params = { uid: quantity > 1 ? `${code} × ${quantity}` : code, count: again };
    return this.translate.instant(again ? 'count.back_again' : 'count.ok', params) as string;
  };

  protected async finish() {
    const { expected, found } = this.bin()!;
    const count = expected - found;
    const text = count ? 'count.ask_finish_missing' : 'count.ask_finish';
    const question = { text, params: { count }, yes: 'count.finish' };
    if (this.busy() || !(await firstValueFrom(this.confirm.ask(question)))) return;
    this.busy.set(true);
    try {
      await this.api.finishBin(this.code(), this.binId(), count);
      this.messages.done('count.done_finish');
      await this.router.navigate(['/warehouse/counts', this.code()]);
    } catch {
      // The interceptor has shown and logged the error. The numbers may have changed.
      this.data.reload();
    }
    this.busy.set(false);
  }
}

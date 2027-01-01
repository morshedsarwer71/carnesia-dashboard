import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { alike } from '@shared/labels';
import { LoadProblem } from '@shared/load-problem';
import { ScanBox } from '@shared/scan-box';
import { firstValueFrom } from 'rxjs';
import { WarehouseApi } from '../warehouse.api';
import { VendorReturnStatus } from '../warehouse.models';
import { VendorReturnStatusPill } from './vendor-return-status';

/** One return to a vendor: scan the pieces, then hand them over. */
@Component({
  selector: 'app-vendor-return',
  imports: [
    DatePipe,
    DecimalPipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
    LoadProblem,
    ScanBox,
    VendorReturnStatusPill,
  ],
  templateUrl: './vendor-return.html',
  styleUrl: '../../../shared/details.scss',
})
export class VendorReturn {
  private readonly api = inject(WarehouseApi);
  private readonly mayWork = inject(AuthService).can('purchase-orders.receive');
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);

  /** From the address. */
  readonly code = input.required<string>();

  private readonly details = resource({
    params: () => this.code(),
    loader: ({ params }) => this.api.vendorReturn(params),
  });
  protected readonly problem = computed(() => {
    const error = this.details.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly data = computed(() =>
    this.details.hasValue() ? this.details.value() : undefined
  );
  protected readonly open = computed(() => this.data()?.statusId === VendorReturnStatus.Open);
  protected readonly works = computed(() => this.mayWork && Boolean(this.data()?.canChange));
  protected readonly busy = signal(false);

  protected reload = () => this.details.reload();

  /** Pieces that differ in nothing stand on one line. */
  protected readonly lines = computed(() =>
    alike(this.data()?.items ?? [], x => `${x.poCode} ${x.price} ${x.isDamaged}`)
  );

  protected readonly add = async (code: string, quantity: number) => {
    const taken = await this.api.returnScanned(this.code(), { code, quantity });
    this.reload();
    return this.translate.instant(taken.shelves ? 'transfer.taken' : 'transfer.taken_loose', {
      ...taken,
    }) as string;
  };

  protected takeOut({ uid, label }: { uid: string; label: string }) {
    return this.run(async () => {
      await this.api.keepPiece(this.code(), uid);
      this.messages.done('vendor_return.taken_out', { uid: label });
    });
  }

  protected act(what: 'handover' | 'cancel') {
    const { pieces, vendorName } = this.data()!;
    return this.run(async () => {
      const sure = await firstValueFrom(
        this.confirm.ask({
          text: `vendor_return.ask_${what}`,
          params: { count: pieces, vendor: vendorName },
          yes: `vendor_return.${what}`,
        })
      );
      if (!sure) return;
      await (what === 'handover'
        ? this.api.handOver(this.code())
        : this.api.cancelVendorReturn(this.code()));
      this.messages.done(`vendor_return.done_${what}`);
    });
  }

  private async run(work: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await work();
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
    this.reload();
  }
}

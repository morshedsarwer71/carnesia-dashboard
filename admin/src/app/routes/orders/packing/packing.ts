import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { alike } from '@shared/labels';
import { LoadProblem } from '@shared/load-problem';
import { ScanBox } from '@shared/scan-box';
import { firstValueFrom } from 'rxjs';
import { OrderStatusPill } from '../order-status';
import { OrdersApi } from '../orders.api';
import { OrderStatus } from '../orders.models';
import { PackLines } from './pack-lines';

/** Packs one order: every piece is scanned into the parcel, so that nothing wrong is sent. */
@Component({
  selector: 'app-packing',
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
    LoadProblem,
    OrderStatusPill,
    PackLines,
    ScanBox,
  ],
  templateUrl: './packing.html',
  styleUrl: '../../../shared/details.scss',
})
export class Packing {
  private readonly api = inject(OrdersApi);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);

  /** From the address. */
  readonly code = input.required<string>();

  protected readonly data = resource({
    params: () => this.code(),
    loader: async ({ params }) => {
      const [order, lines] = await Promise.all([this.api.order(params), this.api.parcel(params)]);
      return { order, lines };
    },
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly order = computed(() =>
    this.data.hasValue() ? this.data.value().order : null
  );
  protected readonly lines = computed(() => (this.data.hasValue() ? this.data.value().lines : []));
  protected readonly left = computed(() =>
    this.lines().reduce((sum, x) => sum + x.quantity - x.packed, 0)
  );
  protected readonly open = computed(() => this.order()?.statusId === OrderStatus.Verified);
  protected readonly packed = computed(() => this.order()?.statusId === OrderStatus.Packed);
  protected readonly busy = signal(false);

  protected readonly inParcel = computed(() => alike(this.order()?.labels ?? []));

  protected readonly scan = async (code: string, quantity: number) => {
    const taken = await this.api.pack(this.code(), code, quantity);
    this.data.reload();
    return this.translate.instant('pack.scanned', { ...taken }) as string;
  };

  protected putBack({ uid, label }: { uid: string; label: string }) {
    return this.run(async () => {
      await this.api.unpack(this.code(), uid);
      this.messages.done('pack.done_back', { uid: label });
    });
  }

  protected unpackAll() {
    return this.run(async () => {
      const code = this.code();
      const question = { text: 'pack.ask_unpack', params: { code }, yes: 'pack.unpack' };
      if (!(await firstValueFrom(this.confirm.ask(question)))) return;
      await this.api.unpackAll(code);
      this.messages.done('pack.done_unpack', { code });
    });
  }

  /** Goes on with the next order of the same pick list. */
  protected finish() {
    return this.run(async () => {
      const code = this.code();
      const pickList = this.order()!.pickListCode;
      await this.api.finishParcel(code);
      this.messages.done('pack.done_finish', { code });
      if (!pickList) return;
      const { lines } = await this.api.pickList(pickList);
      const next = lines.find(x => x.statusId === OrderStatus.Verified);
      await this.router.navigate(
        next ? ['/orders', next.code, 'pack'] : ['/orders/pick-lists', pickList]
      );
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
    this.data.reload();
  }
}

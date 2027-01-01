import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { alike, scanned } from '@shared/labels';
import { LoadProblem } from '@shared/load-problem';
import { ScanBox, ScanProblem } from '@shared/scan-box';
import { TakaPipe } from '@shared/taka.pipe';
import { firstValueFrom } from 'rxjs';
import { round, spread } from '../money';
import { PosApi } from '../pos.api';
import { BillPiece } from '../pos.models';
import { BillStatusPill } from './bill-status';

/** One bill of the counter. Goods that come back are taken here. */
@Component({
  selector: 'app-bill',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
    BillStatusPill,
    LoadProblem,
    ScanBox,
    TakaPipe,
  ],
  templateUrl: './bill.html',
  styleUrls: ['../../../shared/details.scss', './bill.scss'],
})
export class BillPage {
  private readonly api = inject(PosApi);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);

  /** From the address. */
  readonly code = input.required<string>();

  protected readonly data = resource({
    params: () => this.code(),
    loader: ({ params }) => this.api.bill(params),
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly bill = computed(() => (this.data.hasValue() ? this.data.value() : undefined));
  protected readonly backTo = this.auth.can('pos.orders.view') ? '/pos/bills' : '/pos';

  /** Pieces that differ in nothing stand on one line. */
  protected readonly lines = computed(() =>
    alike(this.bill()?.items ?? [], x => `${x.price} ${x.isReturned} ${x.comboSet}`)
  );

  /** What can come back. Combos do so as a whole; on old bills it is not known which pieces make one. */
  protected readonly open = computed(() =>
    this.auth.can('pos.return')
      ? (this.bill()?.items ?? []).filter(x => !x.isReturned && (!x.isCombo || x.comboSet))
      : []
  );
  protected readonly taking = signal(false);
  protected readonly back = linkedSignal<unknown, ReadonlySet<string>>({
    source: this.open,
    computation: () => new Set(),
  });
  protected readonly refund = computed(() =>
    round(
      this.open()
        .filter(x => this.back().has(x.uid))
        .reduce((sum, x) => sum + x.refundValue, 0)
    )
  );
  /** What was never paid is not paid back. */
  protected readonly offDue = computed(() => Math.min(this.refund(), this.bill()?.due ?? 0));
  protected readonly payBack = computed(() => round(this.refund() - this.offDue()));
  protected readonly payments = computed(() =>
    (this.bill()?.payments ?? []).filter(x => x.canRefund > 0)
  );
  /** How the money goes back, by payment. It is proposed and can be changed. */
  protected readonly parts = linkedSignal<ReadonlyMap<number, number>>(() =>
    spread(this.payBack(), this.payments())
  );
  protected readonly differs = computed(
    () => Math.abs([...this.parts().values()].reduce((a, b) => a + b, 0) - this.payBack()) > 0.05
  );
  protected readonly comment = signal('');
  protected readonly busy = signal(false);

  protected tick({ uid, comboSet }: BillPiece, isBack: boolean) {
    const together = this.open().filter(
      x => x.uid === uid || (comboSet && x.comboSet === comboSet)
    );
    this.back.update(before => {
      const now = new Set(before);
      for (const x of together)
        if (isBack) now.add(x.uid);
        else now.delete(x.uid);
      return now;
    });
  }

  protected readonly scan = async (code: string, quantity: number) => {
    const open = this.open().filter(x => !this.back().has(x.uid));
    const pieces = scanned(open, code, quantity);
    if (!pieces.length) {
      // The rest of a combo, which the first scan of it ticked
      const ticked = this.open().filter(x => this.back().has(x.uid) && x.comboSet);
      pieces.push(...scanned(ticked, code, quantity));
    }
    if (!pieces.length) throw new ScanProblem(this.translate.instant('bill.not_here'));
    for (const piece of pieces) this.tick(piece, true);
    const product = `${pieces[0].name} × ${quantity}`;
    return this.translate.instant('back.scanned', { product }) as string;
  };

  protected setPart(id: number, box: HTMLInputElement) {
    this.parts.update(before => new Map(before).set(id, Math.max(0, box.valueAsNumber || 0)));
  }

  protected async takeBack() {
    if (this.busy()) return;
    this.busy.set(true);
    const pieces = [...this.back()];
    const params = { count: pieces.length, amount: new TakaPipe().transform(this.payBack()) };
    try {
      if (
        await firstValueFrom(
          this.confirm.ask({ text: 'bill.ask_back', params, yes: 'bill.take_back' })
        )
      ) {
        const refunds = [...this.parts()]
          .filter(([, amount]) => amount > 0)
          .map(([paymentId, amount]) => ({ paymentId, amount }));
        await this.api.takeBack(this.code(), pieces, refunds, this.comment().trim() || null);
        this.messages.done('bill.done_back', params);
        this.taking.set(false);
        this.comment.set('');
      }
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
    this.data.reload();
  }
}

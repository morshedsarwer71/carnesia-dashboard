import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { ScanBox, ScanProblem } from '@shared/scan-box';
import { TakaPipe } from '@shared/taka.pipe';
import { linesOf, settle, sumsOf } from '../money';
import { PosApi } from '../pos.api';
import { CASH, Payment, PieceOnSale } from '../pos.models';
import { Drafts } from './drafts';

const PHONE = /^01\d{9}$/;

/** Scan, take the money, print the receipt. */
@Component({
  selector: 'app-till',
  imports: [
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
    LoadProblem,
    PictureUrlPipe,
    ScanBox,
    TakaPipe,
  ],
  templateUrl: './till.html',
  styleUrl: './till.scss',
})
export class Till {
  private readonly api = inject(PosApi);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);
  protected readonly drafts = inject(Drafts);
  protected readonly cash = CASH;

  protected readonly place = resource({ loader: () => this.api.place() });
  protected readonly problem = computed(() => this.textOf(this.place.error()));
  protected readonly draft = this.drafts.now;
  protected readonly lines = computed(() => linesOf(this.draft().pieces));

  // The customer
  protected readonly phoneWrong = computed(
    () => this.draft().phone !== '' && !PHONE.test(this.draft().phone)
  );
  protected readonly customer = resource({
    params: () => (PHONE.test(this.draft().phone) ? this.draft().phone : undefined),
    loader: ({ params }) => this.api.customer(params),
  });
  protected readonly known = computed(() =>
    this.customer.hasValue() ? this.customer.value() : null
  );
  protected readonly isNew = computed(
    () => this.customer.status() === 'resolved' && !this.customer.value()
  );
  protected readonly usesCredit = signal(false);

  // The coupon is asked again whenever the amount or the customer changes.
  protected readonly coupon = resource({
    params: () => {
      const { coupon, phone, pieces } = this.draft();
      if (!coupon || !pieces.length) return undefined;
      const amount = sumsOf(pieces, 0, 0, 0).subtotal;
      return { coupon, amount, phone: PHONE.test(phone) ? phone : '' };
    },
    loader: ({ params }) => this.api.couponValue(params.coupon, params.amount, params.phone),
  });
  protected readonly couponProblem = computed(() => this.textOf(this.coupon.error()));

  protected readonly sums = computed(() =>
    sumsOf(
      this.draft().pieces,
      this.coupon.hasValue() ? this.coupon.value() : 0,
      this.usesCredit() ? (this.known()?.credit ?? 0) : 0,
      this.place.hasValue() ? this.place.value().vatPercent : 0
    )
  );

  // The money
  protected readonly type = signal(CASH);
  protected readonly splits = signal(false);
  /** Empty: exactly the total. */
  protected readonly received = signal<number | null>(null);
  protected readonly reference = signal('');
  protected readonly parts = signal<Record<string, number>>({});
  private readonly payments = computed<Payment[]>(() => {
    const total = this.sums().total;
    if (this.splits())
      return Object.entries(this.parts())
        .filter(([, amount]) => amount > 0)
        .map(([type, amount]) => ({ type, amount, reference: null }));
    return this.type() === CASH
      ? [{ type: CASH, amount: this.received() ?? total, reference: null }]
      : [{ type: this.type(), amount: total, reference: this.reference().trim() || null }];
  });
  protected readonly settled = computed(() => settle(this.sums().total, this.payments()));

  protected readonly busy = signal(false);
  /** The bill just sold, until the next customer. */
  protected readonly sold = signal<{ code: string; change: number } | null>(null);
  /** Why a piece can no longer be sold, by its number. */
  protected readonly lost = signal<Record<string, string>>({});
  protected readonly ready = computed(
    () =>
      this.draft().pieces.length > 0 &&
      !this.busy() &&
      !this.phoneWrong() &&
      !this.customer.isLoading() &&
      !this.coupon.isLoading() &&
      !this.couponProblem() &&
      this.settled().left === 0 &&
      !this.settled().tooMuch
  );

  protected readonly scan = async (uid: string) => {
    if (this.draft().pieces.some(x => x.uid === uid))
      throw new ScanProblem(this.translate.instant('pos.scanned_before'));
    const piece = await this.api.piece(uid);
    this.sold.set(null);
    this.drafts.change({ pieces: [...this.draft().pieces, piece] });
    return piece.name;
  };

  protected remove(piece: PieceOnSale) {
    this.drafts.change({ pieces: this.draft().pieces.filter(x => x.uid !== piece.uid) });
  }

  protected lostOf = (pieces: PieceOnSale[]) => pieces.find(x => this.lost()[x.uid]);

  protected setPhone(box: HTMLInputElement) {
    this.usesCredit.set(false);
    this.drafts.change({ phone: box.value.replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, '') });
  }

  protected setPart(type: string, box: HTMLInputElement) {
    this.parts.update(x => ({ ...x, [type]: Math.max(0, box.valueAsNumber || 0) }));
  }

  protected setReceived(box: HTMLInputElement) {
    this.received.set(Number.isNaN(box.valueAsNumber) ? null : Math.max(0, box.valueAsNumber));
  }

  protected async sell() {
    if (!this.ready()) return;
    this.busy.set(true);
    const { pieces, phone, name, coupon } = this.draft();
    const { total, creditUsed } = this.sums();
    const change = this.settled().change;
    try {
      const code = await this.api.sell({
        customerPhone: phone || null,
        customerName: name.trim() || null,
        pieces: pieces.map(x => x.uid),
        coupon: coupon || null,
        credit: creditUsed,
        agreedTotal: total,
        payments: this.payments().filter(x => x.amount > 0),
      });
      this.drafts.clear();
      this.startAgain();
      this.sold.set({ code, change });
    } catch {
      // The interceptor has shown the reason, such as a new price or a piece sold at another till.
      await this.readAgain();
    }
    this.busy.set(false);
  }

  protected hold() {
    this.drafts.hold();
    this.startAgain();
  }

  protected async resume(index: number) {
    this.drafts.resume(index);
    this.startAgain();
    await this.readAgain();
  }

  protected clear() {
    this.drafts.clear();
    this.startAgain();
  }

  private startAgain() {
    this.sold.set(null);
    this.lost.set({});
    this.usesCredit.set(false);
    this.type.set(CASH);
    this.splits.set(false);
    this.received.set(null);
    this.reference.set('');
    this.parts.set({});
  }

  /** Brings the prices up to date and marks what somebody else has sold meanwhile. */
  private async readAgain() {
    const before = this.draft().pieces;
    const lost: Record<string, string> = {};
    const now = await Promise.all(
      before.map(piece =>
        this.api.piece(piece.uid).catch(err => {
          lost[piece.uid] = this.messages.textOf(err);
          return piece;
        })
      )
    );
    if (this.draft().pieces !== before) return;
    this.drafts.change({ pieces: now });
    this.lost.set(lost);
  }

  private textOf(error: Error | undefined) {
    return error ? this.messages.textOf(error.cause ?? error) : '';
  }
}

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
import { ScanBy } from '@shared/labels';
import { LoadProblem } from '@shared/load-problem';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { ScanBox, ScanProblem } from '@shared/scan-box';
import { TakaPipe } from '@shared/taka.pipe';
import { linesOf, settle, sumsOf } from '../money';
import { PosApi } from '../pos.api';
import { CASH, CartGoods, Payment } from '../pos.models';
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
  protected readonly lines = computed(() => linesOf(this.draft().goods));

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
      const { coupon, phone, goods } = this.draft();
      if (!coupon || !goods.length) return undefined;
      const amount = sumsOf(goods, 0, 0, 0).subtotal;
      return { coupon, amount, phone: PHONE.test(phone) ? phone : '' };
    },
    loader: ({ params }) => this.api.couponValue(params.coupon, params.amount, params.phone),
  });
  protected readonly couponProblem = computed(() => this.textOf(this.coupon.error()));

  protected readonly sums = computed(() =>
    sumsOf(
      this.draft().goods,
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
  /** Why goods can no longer be sold, by what their label says. */
  protected readonly lost = signal<Record<string, string>>({});
  protected readonly ready = computed(
    () =>
      this.draft().goods.length > 0 &&
      !this.busy() &&
      !this.phoneWrong() &&
      !this.customer.isLoading() &&
      !this.coupon.isLoading() &&
      !this.couponProblem() &&
      this.settled().left === 0 &&
      !this.settled().tooMuch
  );

  protected readonly scan = async (code: string, quantity: number) => {
    const before = (x: CartGoods) => x.code.toLowerCase() === code.toLowerCase();
    const old = this.draft().goods.find(before);
    if (old && old.scanBy === ScanBy.Piece) throw this.refusal('pos.scanned_before');
    const found = await this.api.goods(code);
    if (found.scanBy === ScanBy.Piece && quantity > 1) throw this.refusal('pos.one_by_one');
    const goods = { ...found, quantity: quantity + (old?.quantity ?? 0) };
    if (goods.quantity > found.available)
      throw this.refusal('pos.only_left', { count: found.available });
    this.sold.set(null);
    const all = this.draft().goods;
    this.drafts.change({ goods: old ? all.map(x => (before(x) ? goods : x)) : [...all, goods] });
    return `${goods.name} × ${goods.quantity}`;
  };

  private refusal = (key: string, params?: Record<string, number>) =>
    new ScanProblem(this.translate.instant(key, params));

  protected remove(goods: CartGoods) {
    this.drafts.change({ goods: this.draft().goods.filter(x => x.code !== goods.code) });
  }

  protected setQuantity(goods: CartGoods, box: HTMLInputElement) {
    const wanted = Math.trunc(box.valueAsNumber) || 1;
    const quantity = Math.min(Math.max(1, wanted), goods.available);
    box.value = `${quantity}`;
    const change = (x: CartGoods) => (x.code === goods.code ? { ...x, quantity } : x);
    this.drafts.change({ goods: this.draft().goods.map(change) });
    this.lost.update(x => ({ ...x, [goods.code]: '' }));
  }

  protected lostOf = (goods: CartGoods[]) => goods.find(x => this.lost()[x.code]);

  protected countOf = (goods: CartGoods[]) => goods.reduce((sum, x) => sum + x.quantity, 0);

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
    const { goods, phone, name, coupon } = this.draft();
    const { total, creditUsed } = this.sums();
    const change = this.settled().change;
    try {
      const code = await this.api.sell({
        customerPhone: phone || null,
        customerName: name.trim() || null,
        goods: goods.map(({ code, quantity }) => ({ code, quantity })),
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
    const before = this.draft().goods;
    const lost: Record<string, string> = {};
    const now = await Promise.all(
      before.map(async old => {
        try {
          const goods = await this.api.goods(old.code);
          if (goods.available < old.quantity)
            lost[old.code] = this.refusal('pos.only_left', { count: goods.available }).message;
          return { ...goods, quantity: old.quantity };
        } catch (err) {
          lost[old.code] = this.messages.textOf(err);
          return old;
        }
      })
    );
    if (this.draft().goods !== before) return;
    this.drafts.change({ goods: now });
    this.lost.set(lost);
  }

  private textOf(error: Error | undefined) {
    return error ? this.messages.textOf(error.cause ?? error) : '';
  }
}

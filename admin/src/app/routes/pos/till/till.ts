import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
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
import { firstValueFrom } from 'rxjs';
import { givenPercent, linesOf, offOf, pack, reduced, savings, settle, sumsOf } from '../money';
import { PosApi } from '../pos.api';
import { Approval, CASH, CartGoods, Off, Payment } from '../pos.models';
import { ApprovalDialog } from './approval-dialog';
import { DiscountDialog, DiscountQuestion } from './discount-dialog';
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
  private readonly dialog = inject(MatDialog);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);
  protected readonly drafts = inject(Drafts);
  protected readonly cash = CASH;

  protected readonly place = resource({ loader: () => this.api.place() });
  protected readonly problem = computed(() => this.textOf(this.place.error()));
  protected readonly draft = this.drafts.now;

  // Combos are found among the scanned goods. Without the list the till still sells.
  private readonly offers = resource({ loader: () => this.api.combos(), defaultValue: [] });
  private readonly combosOnSale = computed(() =>
    this.offers.hasValue() ? this.offers.value() : []
  );
  protected readonly packed = computed(() =>
    pack(this.draft().goods, this.combosOnSale(), this.draft().combos)
  );
  protected readonly savings = computed(() =>
    savings(this.packed().left, this.combosOnSale()).slice(0, 3)
  );
  private readonly priced = computed(() => [...this.packed().left, ...this.packed().combos]);

  /** With the discounts of single products. */
  private readonly goods = computed(() => reduced(this.priced(), this.draft().itemOff));
  protected readonly lines = computed(() =>
    linesOf(reduced(this.packed().left, this.draft().itemOff))
  );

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
      const amount = this.subtotal();
      return { coupon, amount, phone: PHONE.test(phone) ? phone : '' };
    },
    loader: ({ params }) => this.api.couponValue(params.coupon, params.amount, params.phone),
  });
  protected readonly couponProblem = computed(() => this.textOf(this.coupon.error()));

  // What the seller gives
  private readonly subtotal = computed(() => sumsOf(this.goods(), 0, 0, 0).subtotal);
  protected readonly rules = computed(() =>
    this.place.hasValue() ? this.place.value().rules : null
  );
  private readonly given = computed(() => {
    const { itemOff, billOff } = this.draft();
    return givenPercent(this.priced(), itemOff, billOff);
  });
  protected readonly tooHigh = computed(
    () => this.given() > (this.rules()?.discountCeiling ?? 0) + 0.05
  );
  protected readonly needsApproval = computed(() => {
    const free = Math.max(this.rules()?.discountLimit ?? 0, this.draft().approval?.percent ?? 0);
    return !this.tooHigh() && this.given() > free + 0.05;
  });

  protected readonly sums = computed(() =>
    sumsOf(
      this.goods(),
      (this.coupon.hasValue() ? this.coupon.value() : 0) +
        offOf(this.draft().billOff, this.subtotal()),
      this.usesCredit() ? (this.known()?.credit ?? 0) : 0,
      this.place.hasValue() ? this.place.value().vatPercent : 0
    )
  );

  // The money
  protected readonly type = signal(CASH);
  protected readonly splits = signal(false);
  /** The customer pays less now and the rest later. */
  protected readonly onCredit = signal(false);
  /** Empty: exactly the total. */
  protected readonly received = signal<number | null>(null);
  protected readonly reference = signal('');
  protected readonly parts = signal<Record<string, number>>({});
  private readonly payments = computed<Payment[]>(() => {
    const total = this.sums().total;
    if (this.splits() || this.onCredit())
      return Object.entries(this.parts())
        .filter(([, amount]) => amount > 0)
        .map(([type, amount]) => ({ type, amount, reference: null }));
    return this.type() === CASH
      ? [{ type: CASH, amount: this.received() ?? total, reference: null }]
      : [{ type: this.type(), amount: total, reference: this.reference().trim() || null }];
  });
  protected readonly settled = computed(() => settle(this.sums().total, this.payments()));
  protected readonly due = computed(() => (this.onCredit() ? this.settled().left : 0));
  /** How much this customer may still buy on credit. */
  protected readonly room = computed(() => this.known()?.room ?? this.rules()?.creditLimit ?? 0);
  protected readonly dueProblem = computed(() => {
    if (!this.due()) return '';
    return !this.draft().phone ? 'pos.due_phone' : this.due() > this.room() ? 'pos.due_room' : '';
  });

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
      !this.tooHigh() &&
      !this.needsApproval() &&
      this.settled().left === this.due() &&
      !this.dueProblem() &&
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

  protected async discountItem(goods: CartGoods) {
    const { itemOff } = this.draft();
    const price = this.draft().goods.find(x => x.code === goods.code)!.price;
    const off = await this.askDiscount(goods.name, price, itemOff[goods.productCode] ?? null);
    if (off === undefined) return;
    const all = Object.entries(itemOff).filter(([code]) => code !== goods.productCode);
    if (off) all.push([goods.productCode, off]);
    this.drafts.change({ itemOff: Object.fromEntries(all) });
  }

  protected async discountBill() {
    const title = this.translate.instant('pos.discount_bill');
    const billOff = await this.askDiscount(title, this.subtotal(), this.draft().billOff);
    if (billOff !== undefined) this.drafts.change({ billOff });
  }

  /** Undefined when the seller changes nothing. */
  private askDiscount(title: string, price: number, off: Off | null) {
    const data = { title, price, off, rules: this.rules()! };
    return firstValueFrom(
      this.dialog
        .open<DiscountDialog, DiscountQuestion, Off | null>(DiscountDialog, {
          data,
          width: '360px',
        })
        .afterClosed()
    );
  }

  protected async askApproval() {
    const data = this.given();
    const approval = await firstValueFrom(
      this.dialog
        .open<ApprovalDialog, number, Approval>(ApprovalDialog, { data, width: '360px' })
        .afterClosed()
    );
    if (approval) this.drafts.change({ approval });
  }

  protected addCombo(code: string, count: 1 | -1) {
    const used = this.packed().combos.find(x => x.code === code)?.quantity ?? 0;
    this.drafts.change({ combos: { ...this.draft().combos, [code]: used + count } });
  }

  /** How many with this label the combos of the bill take. */
  protected inCombos = (code: string) =>
    this.packed()
      .combos.flatMap(x => x.pieces)
      .reduce((sum, x) => sum + (x.code === code ? x.quantity : 0), 0);

  protected remove(goods: CartGoods) {
    const quantity = this.inCombos(goods.code);
    const change = (x: CartGoods) => (x.code === goods.code ? { ...x, quantity } : x);
    this.drafts.change({
      goods: this.draft()
        .goods.map(change)
        .filter(x => x.quantity),
    });
  }

  protected setQuantity(goods: CartGoods, box: HTMLInputElement) {
    const wanted = Math.trunc(box.valueAsNumber) || 1;
    const inCombos = this.inCombos(goods.code);
    const single = Math.min(Math.max(1, wanted), goods.available - inCombos);
    const quantity = single + inCombos;
    box.value = `${single}`;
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
    const { goods, phone, name, coupon, itemOff, billOff, approval } = this.draft();
    const { left, combos } = this.packed();
    const sold = new Set(left.map(x => x.productCode));
    const { total, creditUsed } = this.sums();
    const change = this.settled().change;
    try {
      const code = await this.api.sell({
        customerPhone: phone || null,
        customerName: name.trim() || null,
        goods: goods.map(({ code, quantity }) => ({ code, quantity })),
        combos: combos.map(({ code, quantity }) => ({ code, quantity })),
        coupon: coupon || null,
        itemDiscounts: Object.entries(itemOff)
          .filter(([productCode]) => sold.has(productCode))
          .map(([productCode, off]) => ({ productCode, ...off })),
        billDiscount: billOff,
        approvalId: approval?.id ?? null,
        credit: creditUsed,
        agreedTotal: total,
        due: this.due(),
        payments: this.payments().filter(x => x.amount > 0),
      });
      this.drafts.clear();
      this.startAgain();
      this.sold.set({ code, change });
    } catch {
      // The interceptor has shown the reason, such as a new price or a piece sold at another till.
      // An approval may have run out, so it is asked again.
      this.drafts.change({ approval: null });
      this.offers.reload();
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
    this.onCredit.set(false);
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

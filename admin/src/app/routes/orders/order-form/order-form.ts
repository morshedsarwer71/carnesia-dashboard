import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { HasChanges } from '@shared/ask-before-leaving';
import { LoadProblem } from '@shared/load-problem';
import { ProductPicker } from '@shared/product-picker';
import { TakaPipe } from '@shared/taka.pipe';
import { amountOf } from '../../warehouse/purchases/quantities';
import { OrdersApi } from '../orders.api';
import { STAFF_SOURCES, Sellable } from '../orders.models';
import { OrderDraft, OrderDrafts } from './order-drafts';
import { Line, contentsOf, isWrong, linesOf, mobileOf } from './order-lines';

/** In the choice of addresses: a new one is typed. */
const NEW_ADDRESS = 0;

/** Takes an order for a customer, or changes one that waits. */
@Component({
  selector: 'app-order-form',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
    ProductPicker,
    TakaPipe,
  ],
  templateUrl: './order-form.html',
  styleUrls: ['../../../shared/lines.scss', './order-form.scss'],
  host: { '(window:beforeunload)': 'warnBeforeClosing($event)' },
})
export class OrderForm implements HasChanges {
  private readonly api = inject(OrdersApi);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly mayLookUp = inject(AuthService).can('orders.place');

  /** From the address, when an order is changed. */
  readonly code = input<string>();

  protected readonly data = resource({
    params: () => ({ code: this.code() }),
    loader: async ({ params: { code } }) => {
      const [areas, order] = await Promise.all([
        this.api.areas(),
        code ? this.api.order(code) : null,
      ]);
      return { areas, order };
    },
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  private readonly loaded = computed(() => (this.data.hasValue() ? this.data.value() : undefined));
  private readonly order = computed(() => this.loaded()?.order ?? null);

  // The customer
  protected readonly phone = linkedSignal(
    () => this.order()?.accountPhone ?? this.order()?.phoneNumber ?? ''
  );
  protected readonly mobile = computed(() => mobileOf(this.phone()));
  /** Looked up as soon as the number is complete. */
  protected readonly lookUp = resource({
    params: () => (this.mayLookUp && this.loaded() && this.mobile()) || undefined,
    loader: ({ params }) => this.api.customer(params),
  });
  protected readonly customer = computed(() =>
    this.lookUp.hasValue() ? (this.lookUp.value() ?? null) : null
  );
  protected readonly addresses = computed(() => {
    const now = this.order()?.address;
    const known = this.customer()?.addresses ?? [];
    return now && !known.some(x => x.id === now.id) ? [now, ...known] : known;
  });
  protected readonly addressId = linkedSignal(
    () => this.order()?.address.id ?? this.addresses()[0]?.id ?? NEW_ADDRESS
  );
  protected readonly newAddress = NEW_ADDRESS;

  // A new address
  protected readonly name = linkedSignal(() => this.customer()?.name ?? '');
  protected readonly street = signal('');
  protected readonly districtId = signal<number | null>(null);
  protected readonly zoneId = signal<number | null>(null);
  protected readonly districts = computed(() => [
    ...new Map(this.loaded()?.areas.map(x => [x.districtId, x.district])),
  ]);
  protected readonly areas = computed(
    () => this.loaded()?.areas.filter(x => x.districtId === this.districtId()) ?? []
  );
  private readonly deliveredTo = computed(() => {
    const id = this.addressId();
    return id === NEW_ADDRESS
      ? this.zoneId()
      : (this.addresses().find(x => x.id === id)?.zoneId ?? null);
  });
  private readonly addressDone = computed(
    () =>
      this.addressId() !== NEW_ADDRESS ||
      !!(this.mobile() && this.name().trim() && this.street().trim() && this.zoneId())
  );

  // What is ordered, and how
  protected readonly lines = linkedSignal<Line[]>(() => {
    const order = this.order();
    return order ? linesOf(order) : [];
  });
  protected readonly taken = computed(() => this.lines().map(x => x.productCode));
  protected readonly find = this.api.sellables;
  protected readonly source = signal<string>(STAFF_SOURCES[0]);
  protected readonly sources = STAFF_SOURCES;
  protected readonly isExpress = signal(false);
  protected readonly coupon = linkedSignal(() => this.order()?.coupon ?? '');
  protected readonly instructions = signal('');

  /** What a new order costs. The API works out offers, coupon and delivery. */
  protected readonly quote = resource({
    params: () => {
      const lines = this.lines();
      if (this.code() || lines.length === 0 || lines.some(isWrong)) return undefined;
      return {
        ...contentsOf(lines, this.coupon()),
        customerId: this.customer()?.id ?? null,
        zoneId: this.deliveredTo(),
        isExpress: this.isExpress(),
      };
    },
    loader: ({ params }) => this.api.quote(params),
  });
  protected readonly cost = computed(() =>
    this.quote.hasValue() && !this.quote.value().problem ? this.quote.value() : null
  );
  protected readonly refusal = computed(() =>
    this.quote.hasValue() ? this.quote.value().problem : null
  );
  /** Before offers, coupon and delivery. */
  protected readonly subtotal = computed(() =>
    this.lines().reduce((sum, x) => sum + x.price * (x.quantity ?? 0), 0)
  );

  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  private changed = false;
  protected readonly drafts = inject(OrderDrafts);
  /** The one that was taken up. It goes when the order is taken or put aside again. */
  private draftTaken: number | null = null;

  protected readonly amountOf = amountOf;
  protected readonly wrong = isWrong;
  protected readonly back = computed(() => {
    const code = this.code();
    return ['/orders', ...(code ? [code] : [])];
  });

  hasChanges() {
    return this.changed;
  }

  protected warnBeforeClosing(event: BeforeUnloadEvent) {
    if (this.hasChanges()) event.preventDefault();
  }

  protected touch() {
    this.changed = true;
  }

  protected add(product: Sellable) {
    this.touch();
    this.lines.update(all => [...all, { ...product, quantity: 1 }]);
  }

  protected setQuantity(productCode: string, quantity: number | null) {
    this.touch();
    this.lines.update(all =>
      all.map(x => (x.productCode === productCode ? { ...x, quantity } : x))
    );
  }

  protected remove(productCode: string) {
    this.touch();
    this.lines.update(all => all.filter(x => x.productCode !== productCode));
  }

  protected keep() {
    this.drafts.keep({
      phone: this.phone(),
      name: this.name(),
      street: this.street(),
      districtId: this.districtId(),
      zoneId: this.zoneId(),
      lines: this.lines(),
      source: this.source(),
      isExpress: this.isExpress(),
      coupon: this.coupon(),
      instructions: this.instructions(),
    });
    this.dropDraft();
    this.changed = false;
    this.messages.done('order.draft_kept');
    void this.router.navigate(['/orders']);
  }

  protected takeUp(draft: OrderDraft) {
    this.touch();
    this.draftTaken = draft.keptAt;
    this.phone.set(draft.phone);
    this.name.set(draft.name);
    this.street.set(draft.street);
    this.districtId.set(draft.districtId);
    this.zoneId.set(draft.zoneId);
    this.lines.set(draft.lines);
    this.source.set(draft.source);
    this.isExpress.set(draft.isExpress);
    this.coupon.set(draft.coupon);
    this.instructions.set(draft.instructions);
  }

  private dropDraft() {
    if (this.draftTaken !== null) this.drafts.remove(this.draftTaken);
    this.draftTaken = null;
  }

  protected async save() {
    if (this.saving()) return;
    this.tried.set(true);
    const [lines, cost, customer] = [this.lines(), this.cost(), this.customer()];
    const code = this.code();
    const ready = this.addressDone() && lines.length > 0 && !lines.some(isWrong);
    if (!ready || (!code && !this.mobile())) {
      this.messages.done('form.incomplete');
      return;
    }
    // Its reason, or that the price is still coming, already shows on the page.
    if (!code && !cost) return;
    const isNew = this.addressId() === NEW_ADDRESS;
    const change = {
      ...contentsOf(lines, this.coupon()),
      addressId: isNew ? null : this.addressId(),
      address: isNew
        ? {
            name: this.name().trim(),
            phoneNumber: this.mobile()!,
            street: this.street().trim(),
            zoneId: this.zoneId()!,
          }
        : null,
    };
    this.saving.set(true);
    try {
      const saved =
        code ??
        (await this.api.take({
          ...change,
          customerId: customer?.id ?? null,
          source: this.source(),
          isExpress: this.isExpress(),
          instructions: this.instructions().trim() || null,
          agreedTotal: cost!.total,
        }));
      if (code) await this.api.change(code, change);
      this.changed = false;
      this.dropDraft();
      this.messages.done(code ? 'order.changed' : 'order.taken', { code: saved });
      await this.router.navigate(['/orders', saved]);
    } catch {
      // The interceptor has shown and logged the error. What was typed stays. Prices may be new.
      this.quote.reload();
    } finally {
      this.saving.set(false);
    }
  }
}

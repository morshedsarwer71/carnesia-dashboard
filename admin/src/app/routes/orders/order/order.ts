import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { TakaPipe } from '@shared/taka.pipe';
import { firstValueFrom } from 'rxjs';
import { OrderStatusPill } from '../order-status';
import { OrdersApi } from '../orders.api';
import { OrderDetails, OrderPiece, OrderStatus, sourceText } from '../orders.models';
import { BookForm } from '../couriers/book-form';
import { DispatchForm } from '../couriers/dispatch-form';
import { courierName } from '../../parcels/couriers';
import { ParcelsApi } from '../../parcels/parcels.api';
import { colourOf } from '../../parcels/parcels.models';
import { ReasonForm, ReasonQuestion } from './reason-form';

/** Every state that the history has words for. 9 is a pick list and 32 a change. */
const KNOWN = [9, 32, ...Object.values(OrderStatus)];

const ASK_HOLD: ReasonQuestion = {
  what: 'hold',
  reasons: ['hold_no_answer', 'hold_later', 'hold_address', 'hold_money'],
};
const ASK_AGAIN: ReasonQuestion = {
  what: 'again',
  hint: 'again_hint',
  reasons: ['hold_no_answer', 'again_not_home', 'hold_later', 'hold_address'],
};

/** In these states there can be a parcel at a courier company. */
const SHIPS = {
  [OrderStatus.Packed]: 1,
  [OrderStatus.WithCourier]: 1,
  [OrderStatus.Delivered]: 1,
  [OrderStatus.Returned]: 1,
  [OrderStatus.PartlyReturned]: 1,
};

/** One order, with what can be done with it now. */
@Component({
  selector: 'app-order',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
    LoadProblem,
    OrderStatusPill,
    PictureUrlPipe,
    TakaPipe,
  ],
  templateUrl: './order.html',
  styleUrls: ['../../../shared/details.scss', './order.scss'],
})
export class Order {
  private readonly api = inject(OrdersApi);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(Confirm);
  private readonly dialog = inject(MatDialog);
  private readonly messages = inject(MessageService);
  private readonly parcels = inject(ParcelsApi);

  readonly code = input.required<string>();

  protected readonly data = resource({
    params: () => this.code(),
    loader: ({ params }) => this.api.order(params),
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  /** What is shown stays while the same order loads again. */
  protected readonly order = linkedSignal<OrderDetails | undefined, OrderDetails | undefined>({
    source: () => (this.data.hasValue() ? this.data.value() : undefined),
    computation: (now, before) =>
      now ?? (before?.value?.code === this.code() ? before.value : undefined),
  });
  /** Its parcel at a courier company. Without it the order still shows. */
  private readonly booked = resource({
    params: () =>
      this.auth.can('parcels.view') && (this.order()?.statusId ?? 0) in SHIPS
        ? this.order()
        : undefined,
    loader: ({ params }) => this.parcels.ofOrders([params.code]),
  });
  protected readonly parcel = computed(() =>
    this.booked.hasValue() ? this.booked.value().at(0) : undefined
  );
  /** The courier has it, so a second booking would be refused. */
  protected readonly isBooked = computed(() => {
    const parcel = this.parcel();
    return !!parcel && !['draft', 'returned', 'cancelled', 'lost'].includes(parcel.status);
  });
  protected readonly nameOf = courierName;
  protected readonly colourOfStep = colourOf;
  protected readonly busy = signal(false);
  protected readonly note = signal('');

  protected readonly can = computed(() => {
    const order = this.order();
    if (!order) return null;
    const waits = order.statusId === OrderStatus.Waiting;
    const verified = order.statusId === OrderStatus.Verified;
    const packed = order.statusId === OrderStatus.Packed;
    const sent = order.statusId === OrderStatus.WithCourier;
    const has = [OrderStatus.Delivered, OrderStatus.PartlyReturned].includes(order.statusId);
    const sends = this.auth.can('orders.dispatch');
    const verifies = this.auth.can('orders.verify');
    const holds = this.auth.can('orders.hold.view');
    return {
      verify: waits && verifies,
      hold: waits && !order.onHold && holds,
      release: waits && order.onHold && holds,
      change: waits && !order.isPaid && this.auth.can('orders.edit'),
      reopen: verified && verifies,
      pack: verified && this.auth.can('orders.pack'),
      unpack: packed && this.auth.can('orders.pack'),
      give: packed && sends,
      book:
        packed &&
        sends &&
        !this.isBooked() &&
        this.auth.can('parcels.book') &&
        this.auth.can('parcels.view'),
      deliver: sent && sends,
      again: sent && sends,
      takeBack: (sent || has) && this.auth.can('returns.manage'),
      cancel: (waits || verified) && this.auth.can('orders.cancel'),
      note: this.auth.can('orders.comment'),
    };
  });
  protected readonly hasButtons = computed(() => {
    return Object.entries(this.can()!).some(([what, may]) => may && what !== 'note');
  });
  /** Something came back that is no stock until it lies on a shelf. */
  protected readonly waiting = computed(() => this.order()!.labels.some(x => x.needsShelf));
  protected readonly sourceText = sourceText;
  protected readonly isCancelled = computed(() => this.order()?.statusId === OrderStatus.Cancelled);
  protected readonly eventText = ({ statusId, details }: OrderDetails['history'][number]) => {
    // Packed once more: it was unpacked, or the courier brought it back.
    if (details && statusId === OrderStatus.Verified) return 'order.event_unpacked';
    if (details && statusId === OrderStatus.Packed) return 'order.event_again';
    return `order.event_${KNOWN.includes(statusId) ? statusId : 'other'}`;
  };
  /** The reason that staff gave. Other states hold notes of the system. */
  protected readonly reasonOf = ({ statusId, details }: OrderDetails['history'][number]) =>
    [OrderStatus.Packed, OrderStatus.Returned, OrderStatus.PartlyReturned].includes(statusId)
      ? details
      : null;
  protected readonly stateOf = (piece: OrderPiece) => {
    if (piece.isDamaged) return 'back.damaged';
    if (piece.needsShelf) return 'back.needs_shelf';
    return piece.isReturned ? 'back.is_back' : null;
  };

  protected reload = () => this.data.reload();

  protected verify = () => this.run('verify', () => this.api.verify(this.code()));
  protected release = () => this.run('release', () => this.api.release(this.code()));
  protected reopen = () => this.run('reopen', () => this.api.reopen(this.code()), true);
  protected cancel = () => this.run('cancel', () => this.api.cancel(this.code()), true);

  protected deliver = () => this.run('deliver', () => this.api.deliver([this.code()]), true);

  protected async hold() {
    const reason = await this.askReason(ASK_HOLD);
    if (reason) await this.run('hold', () => this.api.hold(this.code(), reason));
  }

  protected async again() {
    const reason = await this.askReason(ASK_AGAIN);
    if (reason) await this.run('again', () => this.api.sendAgain(this.code(), reason));
  }

  private askReason(data: ReasonQuestion) {
    const open = this.dialog.open<ReasonForm, ReasonQuestion, string>(ReasonForm, {
      data,
      width: '460px',
    });
    return firstValueFrom(open.afterClosed());
  }

  protected async give() {
    const { code, address } = this.order()!;
    const open = this.dialog.open<DispatchForm, unknown, boolean>(DispatchForm, {
      data: [{ code, customerName: address.name }],
      width: '520px',
    });
    if (await firstValueFrom(open.afterClosed()))
      this.messages.done('courier.done_give', { count: 1 });
    this.reload();
  }

  /** At a courier company, without typing anything. */
  protected async book() {
    const { code, address } = this.order()!;
    const data = [{ code, customerName: address.name }];
    const open = this.dialog.open(BookForm, { data, width: '520px', disableClose: true });
    await firstValueFrom(open.afterClosed());
    this.reload();
  }

  protected addNote() {
    const text = this.note().trim();
    if (!text) return;
    void this.run('note', async () => {
      await this.api.addNote(this.code(), text);
      this.note.set('');
    });
  }

  private async run(what: string, work: () => Promise<unknown>, ask = false) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const params = { code: this.code() };
      const question = { text: `order.ask_${what}`, params, yes: `order.${what}` };
      if (ask && !(await firstValueFrom(this.confirm.ask(question)))) return;
      await work();
      this.messages.done(`order.done_${what}`, params);
    } catch {
      // The interceptor has shown and logged the error.
    } finally {
      this.busy.set(false);
      this.reload();
    }
  }
}

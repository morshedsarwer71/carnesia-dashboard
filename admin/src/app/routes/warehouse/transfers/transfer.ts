import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, resource, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Approvals } from '@shared/approvals';
import { Confirm } from '@shared/confirm';
import { alike } from '@shared/labels';
import { LoadProblem } from '@shared/load-problem';
import { firstValueFrom } from 'rxjs';
import { BinSelect } from '../bin-select';
import { ScanBox } from '@shared/scan-box';
import { WarehouseApi } from '../warehouse.api';
import { TransferProgress, TransferStatus } from '../warehouse.models';
import { TransferStatusPill } from './transfer-status';

/** What can be done with a transfer beside scanning its pieces. */
const ACTIONS = {
  start: 'startPicking',
  stop: 'stopPicking',
  send: 'sendTransfer',
  cancel: 'cancelTransfer',
  finish: 'finishReceiving',
} as const;
type Action = keyof typeof ACTIONS;

/** One transfer. Shows the step that waits, to the staff of the store that has to do it. */
@Component({
  selector: 'app-transfer',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
    BinSelect,
    LoadProblem,
    ScanBox,
    TransferStatusPill,
  ],
  templateUrl: './transfer.html',
  styleUrl: '../../../shared/details.scss',
})
export class Transfer {
  private readonly api = inject(WarehouseApi);
  private readonly approvals = inject(Approvals);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);

  /** From the address. */
  readonly code = input.required<string>();

  protected readonly data = resource({
    params: () => this.code(),
    loader: ({ params }) => this.api.transfer(params),
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly transfer = computed(() =>
    this.data.hasValue() ? this.data.value() : undefined
  );
  protected readonly busy = signal(false);
  private readonly select = viewChild(BinSelect);
  protected readonly bin = computed(() => this.select()?.bin());

  /** What this user can do now. */
  protected readonly can = computed(() => {
    const transfer = this.transfer();
    if (!transfer) return null;
    const { Open, Picking, OnTheWay, PartlyReceived } = TransferStatus;
    const is = (...any: TransferStatus[]) => any.includes(transfer.statusId);
    const works = this.auth.can('transfers.process');
    return {
      change: this.auth.can('transfers.edit') && is(Open),
      start: works && transfer.youSend && is(Open),
      pick: works && transfer.youSend && is(Picking),
      cancel: works && (is(Open) || (is(Picking) && transfer.youSend)),
      receive: works && transfer.youReceive && is(OnTheWay, PartlyReceived),
    };
  });
  /** Names the store that has to act, when it is not the user's. */
  protected readonly waitsFor = computed(() => {
    const transfer = this.transfer();
    if (!transfer) return null;
    const { Open, Picking, OnTheWay, PartlyReceived } = TransferStatus;
    if ([Open, Picking].includes(transfer.statusId) && !transfer.youSend)
      return { text: 'transfer.waits_sender', store: transfer.fromStore };
    if ([OnTheWay, PartlyReceived].includes(transfer.statusId) && !transfer.youReceive)
      return { text: 'transfer.waits_receiver', store: transfer.toStore };
    return null;
  });
  protected readonly onTheWay = computed(() =>
    (this.transfer()?.items ?? []).flatMap(x =>
      x.onTheWay.map(piece => ({ ...piece, name: x.productName }))
    )
  );
  protected readonly groups = computed(() => alike(this.onTheWay()));
  protected readonly placesOf = (item: TransferProgress['items'][number]) =>
    item.bins.map(x => `${x.binName} (${x.stock})`).join(', ');

  protected reload = () => this.data.reload();

  protected readonly pick = async (code: string, quantity: number) => {
    const taken = await this.api.pick(this.code(), { code, quantity });
    this.reload();
    return this.translate.instant('transfer.taken', { ...taken }) as string;
  };

  protected readonly receive = async (code: string, quantity: number) => {
    const bin = this.bin()!;
    await this.api.receiveScanned(this.code(), { code, quantity }, bin.id);
    this.reload();
    this.select()?.reload();
    const uid = quantity > 1 ? `${code} × ${quantity}` : code;
    return this.translate.instant('transfer.scanned_in', { uid, bin: bin.binName }) as string;
  };

  protected receiveAll() {
    const [bin, count] = [this.bin()!, this.onTheWay().length];
    return this.run(async () => {
      if (!(await this.sure('receive_all', { bin: bin.binName, count }))) return;
      await this.api.receiveAll(this.code(), bin.id);
      this.messages.done('shelf.saved', { bin: bin.binName, count });
      this.select()?.reload();
    });
  }

  protected putBack({ uid, label }: { uid: string; label: string }) {
    return this.run(async () => {
      await this.api.putBack(this.code(), uid);
      this.messages.done('transfer.done_back', { uid: label });
    });
  }

  protected act(action: Action, ask: boolean) {
    const { quantity, picked, toStore } = this.transfer()!;
    const params = { count: picked, store: toStore, left: quantity - picked };
    return this.run(async () => {
      if (ask && !(await this.sure(action, params))) return;
      await this.api[ACTIONS[action]](this.code());
      const arrived = action === 'send' && this.approvals.automatic().transfers;
      this.messages.done(arrived ? 'transfer.done_send_auto' : `transfer.done_${action}`, params);
    });
  }

  private sure(what: string, params: Record<string, unknown>) {
    const question = { text: `transfer.ask_${what}`, params, yes: `transfer.${what}` };
    return firstValueFrom(this.confirm.ask(question));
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

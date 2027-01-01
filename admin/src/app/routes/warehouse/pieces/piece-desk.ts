import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { TakaPipe } from '@shared/taka.pipe';
import { BinSelect } from '../bin-select';
import { ScanBox } from '@shared/scan-box';
import { WarehouseApi } from '../warehouse.api';
import { ExpiryDate } from './expiry-date';
import { PieceTable } from './piece-table';
import { nameOfStatus } from './piece-status';
import { GoodsDesk } from './goods-desk';
import { Goods, Piece } from '../warehouse.models';

/**
 * All UIDs, and behind each: what is it, where does it lie, where has it been? A scanned label opens
 * it too. From here it can change shelves.
 */
@Component({
  selector: 'app-piece-desk',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
    BinSelect,
    ExpiryDate,
    GoodsDesk,
    PictureUrlPipe,
    PieceTable,
    ScanBox,
    TakaPipe,
  ],
  templateUrl: './piece-desk.html',
  styleUrls: ['../../../shared/details.scss', './piece-desk.scss'],
})
export class PieceDesk {
  private readonly api = inject(WarehouseApi);
  private readonly auth = inject(AuthService);
  private readonly messages = inject(MessageService);

  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** From the address: the piece to show. */
  readonly uid = input<string>();

  protected readonly maySeePurchase = this.auth.can('purchase-orders.view');
  protected readonly piece = signal<Piece | null>(null);
  protected readonly goods = signal<Goods | null>(null);
  protected readonly saving = signal(false);
  private readonly select = viewChild(BinSelect);
  protected readonly bin = computed(() => this.select()?.bin());

  /** How this user can change the shelf, if at all. */
  protected readonly how = computed<'put-away' | 'move' | null>(() => {
    const piece = this.piece();
    if (piece?.needsShelf) return 'put-away';
    return piece?.canMove && this.auth.can('stock.relocate') ? 'move' : null;
  });

  protected readonly nameOf = nameOfStatus;

  constructor() {
    effect(() => {
      const uid = this.uid();
      if (uid) this.look(uid).catch(err => this.messages.error(err));
      else this.piece.set(null);
    });
  }

  /** Back to the list, where it was. */
  protected close() {
    this.piece.set(null);
    this.goods.set(null);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { uid: null },
      queryParamsHandling: 'merge',
    });
  }

  protected readonly look = async (code: string) => {
    this.piece.set(null);
    const { piece, goods } = await this.api.look(code);
    this.piece.set(piece);
    this.goods.set(goods);
    return code;
  };

  protected async shelve() {
    const [piece, how, bin] = [this.piece()!, this.how()!, this.bin()!];
    this.saving.set(true);
    try {
      await this.api.shelve(how, { code: piece.uid, quantity: 1, binId: bin.id });
      this.messages.done('piece.shelved', { bin: bin.binName });
      this.select()?.reload();
      await this.look(piece.uid);
    } catch (err) {
      this.messages.error(err);
    }
    this.saving.set(false);
  }
}

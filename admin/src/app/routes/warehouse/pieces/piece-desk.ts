import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { TakaPipe } from '@shared/taka.pipe';
import { BinSelect } from '../bin-select';
import { ScanBox } from '@shared/scan-box';
import { WarehouseApi } from '../warehouse.api';
import { ExpiryDate } from './expiry-date';
import { GoodsDesk } from './goods-desk';
import { Goods, Piece } from '../warehouse.models';

/** The steps in the life of a piece that have a name here. The API can add others. */
const NAMED = [6, 11, 16, 17, 18, 19, 22, 23, 25, 27, 28, 31, 33];

/** Scan a label: what is it, where does it lie, where has it been? From here it can change shelves. */
@Component({
  selector: 'app-piece-desk',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    TranslatePipe,
    BinSelect,
    ExpiryDate,
    GoodsDesk,
    PictureUrlPipe,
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

  protected nameOf(status: number | null) {
    if (status === null) return 'piece.status_none';
    return `piece.status_${NAMED.includes(status) ? status : 'other'}`;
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

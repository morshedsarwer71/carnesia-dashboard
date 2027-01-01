import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asNumber, asPage, asPageSize, asText } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { firstValueFrom } from 'rxjs';
import { WarehouseApi } from '../warehouse.api';
import { BinLine } from '../warehouse.models';
import { BinForm } from './bin-form';

/** The shelves of all stores and how full they are. */
@Component({
  selector: 'app-bin-list',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatPaginatorModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  templateUrl: './bin-list.html',
  styleUrl: './bin-list.scss',
})
export class BinList {
  private readonly api = inject(WarehouseApi);
  private readonly dialog = inject(MatDialog);
  private readonly messages = inject(MessageService);

  readonly text = input('', { transform: asText });
  readonly store = input(null, { transform: asNumber });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly canManage = inject(AuthService).can('bins.manage');

  protected readonly list = new PagedList(
    this.api.bins(
      computed(() => ({
        text: this.text(),
        storeId: this.store(),
        page: this.page(),
        pageSize: this.size(),
      }))
    ),
    this.page,
    this.size
  );
  protected readonly stores = resource({ loader: this.api.stores });

  protected percent(bin: BinLine) {
    return bin.capacity > 0 ? Math.min(100, (bin.currentStock / bin.capacity) * 100) : 0;
  }

  protected async edit(bin: BinLine | null) {
    const open = this.dialog.open<BinForm, BinLine | null, string>(BinForm, {
      data: bin,
      width: '520px',
    });
    const name = await firstValueFrom(open.afterClosed());
    if (!name) return;
    this.messages.done('bin.saved', { name });
    this.list.reload();
  }

  protected async toggle(bin: BinLine) {
    try {
      await this.api.toggleBin(bin.id);
    } catch {
      return; // The interceptor has shown and logged the error.
    }
    this.messages.done(bin.isActive ? 'bin.now_off' : 'bin.now_on', { name: bin.binName });
    this.list.reload();
  }
}

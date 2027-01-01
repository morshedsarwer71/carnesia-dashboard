import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asNumber, asPage, asPageSize, asText } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { StockPill } from '@shared/stock-pill';
import { TakaPipe } from '@shared/taka.pipe';
import { WarehouseApi } from '../warehouse.api';

/** How many pieces of each product there are. A touch on one shows on which shelves. */
@Component({
  selector: 'app-stock-list',
  imports: [
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
    PictureUrlPipe,
    StockPill,
    TakaPipe,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  templateUrl: './stock-list.html',
  styleUrl: './stock-list.scss',
})
export class StockList {
  private readonly api = inject(WarehouseApi);

  readonly text = input('', { transform: asText });
  readonly store = input(null, { transform: asNumber });
  readonly level = input<string>();
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly list = new PagedList(
    this.api.stock(
      computed(() => ({
        text: this.text(),
        storeId: this.store(),
        level: this.level() ?? null,
        page: this.page(),
        pageSize: this.size(),
      }))
    ),
    this.page,
    this.size
  );
  protected readonly stores = resource({ loader: this.api.stores });

  protected readonly mayLabel = inject(AuthService).can('labels.manage');

  /** The product whose shelves are shown. */
  protected readonly open = signal<string | undefined>(undefined);
  protected readonly places = resource({
    params: () => this.open(),
    loader: ({ params }) => this.api.places(params),
  });

  protected toggle(productCode: string) {
    this.open.update(now => (now === productCode ? undefined : productCode));
  }
}

import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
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
import { TakaPipe } from '@shared/taka.pipe';
import { WarehouseApi } from '../warehouse.api';
import { PurchaseStatus } from '../warehouse.models';
import { PurchaseStatusPill } from './purchase-status';

@Component({
  selector: 'app-purchase-list',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
    PurchaseStatusPill,
    TakaPipe,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  templateUrl: './purchase-list.html',
  styles: `
    .code {
      display: block;
      padding: 10px 0;
      color: inherit;
    }
  `,
})
export class PurchaseList {
  private readonly api = inject(WarehouseApi);

  readonly text = input('', { transform: asText });
  readonly status = input(null, { transform: asNumber });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly canAdd = inject(AuthService).can('purchase-orders.create');
  /** In the order in which a purchase goes through them. */
  protected readonly statuses = [
    PurchaseStatus.Waiting,
    PurchaseStatus.Approved,
    PurchaseStatus.PartlyReceived,
    PurchaseStatus.Received,
    PurchaseStatus.Cancelled,
  ];

  protected readonly list = new PagedList(
    this.api.purchases(
      computed(() => ({
        text: this.text(),
        statusId: this.status(),
        page: this.page(),
        pageSize: this.size(),
      }))
    ),
    this.page,
    this.size
  );
}

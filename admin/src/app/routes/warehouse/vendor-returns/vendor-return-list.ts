import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatDialog } from '@angular/material/dialog';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asNumber, asPage, asPageSize, asText } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { WarehouseApi } from '../warehouse.api';
import { VendorReturnStatus } from '../warehouse.models';
import { VendorReturnForm } from './vendor-return-form';
import { VendorReturnStatusPill } from './vendor-return-status';

@Component({
  selector: 'app-vendor-return-list',
  imports: [
    DatePipe,
    DecimalPipe,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
    VendorReturnStatusPill,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  templateUrl: './vendor-return-list.html',
  styles: `
    .code {
      display: block;
      padding: 10px 0;
      color: inherit;
    }
  `,
})
export class VendorReturnList {
  private readonly api = inject(WarehouseApi);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);

  readonly text = input('', { transform: asText });
  readonly status = input(null, { transform: asNumber });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly canAdd = inject(AuthService).can('purchase-orders.receive');
  protected readonly statuses = [
    VendorReturnStatus.Open,
    VendorReturnStatus.HandedOver,
    VendorReturnStatus.Cancelled,
  ];

  protected readonly list = new PagedList(
    this.api.vendorReturns(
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

  protected add() {
    this.dialog
      .open<VendorReturnForm, void, string>(VendorReturnForm, { width: '460px' })
      .afterClosed()
      .subscribe(code => code && this.router.navigate(['/warehouse/vendor-returns', code]));
  }
}

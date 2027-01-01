import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asNumber, asPage, asPageSize, asText } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { TakaPipe } from '@shared/taka.pipe';
import { PosApi } from '../pos.api';
import { BillStatus } from '../pos.models';
import { BillStatusPill } from './bill-status';

/** The bills of the user's store. */
@Component({
  selector: 'app-bill-list',
  imports: [
    DatePipe,
    RouterLink,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    TranslatePipe,
    BillStatusPill,
    LoadProblem,
    TakaPipe,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  templateUrl: './bill-list.html',
  styles: `
    .code {
      display: block;
      padding: 10px 0;
      color: inherit;
    }

    .due {
      color: var(--c3);
    }
  `,
})
export class BillList {
  private readonly api = inject(PosApi);

  readonly text = input('', { transform: asText });
  readonly status = input(null, { transform: asNumber });
  readonly from = input('', { transform: asText });
  readonly to = input('', { transform: asText });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly statuses = [BillStatus.Sold, BillStatus.PartlyReturned, BillStatus.Returned];
  protected readonly filtered = computed(() =>
    Boolean(this.text() || this.status() || this.from() || this.to())
  );

  protected readonly list = new PagedList(
    this.api.bills(
      computed(() => ({
        text: this.text(),
        statusId: this.status(),
        from: this.from(),
        to: this.to(),
        page: this.page(),
        pageSize: this.size(),
      }))
    ),
    this.page,
    this.size
  );
}

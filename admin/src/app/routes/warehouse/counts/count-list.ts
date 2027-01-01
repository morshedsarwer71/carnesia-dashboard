import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asPage, asPageSize } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { firstValueFrom } from 'rxjs';
import { WarehouseApi } from '../warehouse.api';
import { CountStatus } from '../warehouse.models';
import { CountStart } from './count-start';

/** The stock counts of all stores. */
@Component({
  selector: 'app-count-list',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatPaginatorModule,
    TranslatePipe,
    LoadProblem,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  templateUrl: './count-list.html',
  styles: `
    .code {
      display: block;
      padding: 10px 0;
      color: inherit;
    }
  `,
})
export class CountList {
  private readonly api = inject(WarehouseApi);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);

  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly canAdd = inject(AuthService).can('cycle-counts.create');
  protected readonly Open = CountStatus.Open;

  protected readonly list = new PagedList(
    this.api.counts(computed(() => ({ page: this.page(), pageSize: this.size() }))),
    this.page,
    this.size
  );

  protected async add() {
    const open = this.dialog.open<CountStart, void, string>(CountStart, { width: '420px' });
    const code = await firstValueFrom(open.afterClosed());
    if (code) await this.router.navigate(['/warehouse/counts', code]);
  }
}

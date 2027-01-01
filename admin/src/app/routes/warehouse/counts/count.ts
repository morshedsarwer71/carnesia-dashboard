import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { alike } from '@shared/labels';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asPage, asPageSize, asText } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { TakaPipe } from '@shared/taka.pipe';
import { firstValueFrom } from 'rxjs';
import { WarehouseApi } from '../warehouse.api';
import { CountStatus } from '../warehouse.models';

/** One stock count: its shelves, and the pieces that are missing. */
@Component({
  selector: 'app-count',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    TranslatePipe,
    LoadProblem,
    TakaPipe,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  templateUrl: './count.html',
  styleUrl: '../../../shared/details.scss',
})
export class Count {
  private readonly api = inject(WarehouseApi);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);

  /** From the address. */
  readonly code = input.required<string>();
  readonly text = input('', { transform: asText });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly Open = CountStatus.Open;
  protected readonly canClose = inject(AuthService).can('cycle-counts.manage');
  protected readonly data = resource({
    params: () => this.code(),
    loader: async ({ params }) => {
      const [count, missing] = await Promise.all([
        this.api.count(params),
        this.api.missing(params),
      ]);
      return { ...count, pieces: alike(missing, x => x.binName) };
    },
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : this.list.problem();
  });
  protected readonly list = new PagedList(
    this.api.countedBins(
      this.code,
      computed(() => ({ text: this.text(), page: this.page(), pageSize: this.size() }))
    ),
    this.page,
    this.size
  );
  protected readonly busy = signal(false);

  protected reload() {
    this.data.reload();
    this.list.reload();
  }

  protected async close() {
    const question = { text: 'count.ask_close', yes: 'count.close' };
    if (this.busy() || !(await firstValueFrom(this.confirm.ask(question)))) return;
    this.busy.set(true);
    try {
      await this.api.closeCount(this.code());
      this.messages.done('count.done_close');
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
    this.reload();
  }
}

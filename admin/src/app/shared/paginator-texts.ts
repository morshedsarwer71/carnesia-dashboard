import { Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { TranslateService } from '@ngx-translate/core';
import { startWith } from 'rxjs';

@Injectable()
export class PaginatorTexts extends MatPaginatorIntl {
  private readonly translate = inject(TranslateService);

  constructor() {
    super();
    this.translate.onLangChange.pipe(startWith(null), takeUntilDestroyed()).subscribe(() => {
      this.itemsPerPageLabel = this.translate.instant('paginator.size');
      this.nextPageLabel = this.translate.instant('paginator.next');
      this.previousPageLabel = this.translate.instant('paginator.previous');
      this.changes.next();
    });
  }

  override getRangeLabel = (page: number, size: number, total: number) =>
    this.translate.instant('paginator.range', {
      from: total === 0 ? 0 : page * size + 1,
      to: Math.min((page + 1) * size, total),
      total,
    });
}

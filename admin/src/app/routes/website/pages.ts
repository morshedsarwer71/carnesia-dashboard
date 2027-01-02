import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { problemOfResource } from '@shared/loaded';
import { SwitchListApi } from '@shared/switch-list.api';
import { addressOfPage } from './design/look';
import { ShownList, ShownRow } from './shown-list';

export interface PageLine {
  slug: string;
  title: string;
  isPolicy: boolean;
  isShown: boolean;
  position: number;
}

/** Pages of text: about the shop, its policies, and whatever else it writes. */
@Component({
  selector: 'app-pages',
  imports: [MatButtonModule, MatIconModule, RouterLink, TranslatePipe, ShownList],
  template: `
    <div class="toolbar">
      <p class="muted">{{ 'page.about' | translate }}</p>
      <span class="fill"></span>
      <a matButton="filled" routerLink="/website/pages/new">
        <mat-icon svgIcon="add" />
        {{ 'page.add' | translate }}
      </a>
    </div>
    <app-shown-list
      none="site.empty"
      [rows]="rows()"
      [problem]="problem()"
      (again)="pages.reload()"
      (edited)="router.navigate(['/website/pages', slugOf($event)])"
      (switched)="switch($event)"
      (removed)="remove($event)"
    />
  `,
})
export class Pages {
  private readonly api = inject(SwitchListApi);
  private readonly translate = inject(TranslateService);
  protected readonly router = inject(Router);

  protected readonly pages = resource({
    loader: () => this.api.get<PageLine[]>('website/pages'),
  });
  protected readonly problem = problemOfResource(this.pages);
  /** A page has its address and no number, so the number is its place in the list. */
  protected readonly rows = computed<ShownRow[] | null>(() =>
    this.pages.hasValue()
      ? this.pages.value().map((x, id) => ({
          id,
          name: x.title,
          isShown: x.isShown,
          notes: [
            addressOfPage(x),
            ...(x.isPolicy ? [this.translate.instant('page.policy') as string] : []),
          ],
        }))
      : null
  );

  protected slugOf = ({ id }: ShownRow) => this.pages.value()![id].slug;

  protected async switch(row: ShownRow) {
    const path = `website/pages/${this.slugOf(row)}`;
    if (await this.api.switch(path, !row.isShown)) this.pages.reload();
  }

  protected async remove(row: ShownRow) {
    if (await this.api.remove(`website/pages/${this.slugOf(row)}`, row.name)) this.pages.reload();
  }
}

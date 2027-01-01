import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { problemOfResource } from '@shared/loaded';
import { ProductLine } from '@shared/product-lines';
import { Records } from '@shared/record-dialog';
import { SwitchListApi } from '@shared/switch-list.api';
import { ShownList, ShownRow } from './shown-list';

interface Bunch {
  id: number;
  name: string;
  description: string;
  imageUrl: string | null;
  isShown: boolean;
  link: string | null;
  products: number;
}

const PATH = 'website/bunches';

/** Products that have a page of their own, such as gifts for Eid. */
@Component({
  selector: 'app-bunches',
  imports: [MatButtonModule, MatIconModule, TranslatePipe, ShownList],
  template: `
    <div class="toolbar">
      <span class="muted">{{ 'site.bunch_about' | translate }}</span>
      <span class="fill"></span>
      <button matButton="filled" type="button" (click)="edit(null)">
        <mat-icon svgIcon="add" />
        {{ 'site.add_bunch' | translate }}
      </button>
    </div>
    <app-shown-list
      none="site.empty"
      [rows]="rows()"
      [problem]="problem()"
      (again)="bunches.reload()"
      (edited)="edit($event)"
      (switched)="switch($event)"
      (removed)="remove($event)"
    />
  `,
})
export class Bunches {
  private readonly api = inject(SwitchListApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);

  protected readonly bunches = resource({ loader: () => this.api.get<Bunch[]>(PATH) });
  protected readonly problem = problemOfResource(this.bunches);
  protected readonly rows = computed(() =>
    this.bunches.hasValue()
      ? this.bunches.value().map(x => ({
          ...x,
          picture: x.imageUrl,
          notes: [this.translate.instant('campaign.count', { count: x.products }), x.link ?? ''],
        }))
      : null
  );

  protected async edit(row: ShownRow | null) {
    let old: { bunch: Bunch; products: ProductLine[] } | null = null;
    try {
      if (row) old = await this.api.get(`${PATH}/${row.id}`);
    } catch (err) {
      return this.messages.error(err);
    }
    const saved = await this.records.edit({
      title: 'site.bunch',
      fields: [
        { key: 'name', label: 'promo.name', required: true, maxLength: 200 },
        { key: 'products', label: 'menu.products', kind: 'products', required: true },
        {
          key: 'picture',
          label: 'promo.picture',
          kind: 'picture',
          shape: 'banner',
          required: true,
          path: old?.bunch.imageUrl,
        },
        { key: 'description', label: 'promo.description', kind: 'long', maxLength: 4000 },
      ],
      value: {
        name: old?.bunch.name ?? '',
        products: old?.products ?? [],
        picture: null as string | null,
        description: old?.bunch.description ?? '',
      },
      save: ({ products, ...x }) =>
        this.api.save(row ? `${PATH}/${row.id}` : PATH, !row, {
          ...x,
          productIds: products.map(p => p.productId),
        }),
    });
    if (!saved) return;
    this.messages.done(row?.isShown ? 'promo.saved' : 'site.saved_hidden');
    this.bunches.reload();
  }

  protected async switch(row: ShownRow) {
    if (await this.api.switch(`${PATH}/${row.id}`, !row.isShown)) this.bunches.reload();
  }

  protected async remove(row: ShownRow) {
    if (await this.api.remove(`${PATH}/${row.id}`, row.name)) this.bunches.reload();
  }
}

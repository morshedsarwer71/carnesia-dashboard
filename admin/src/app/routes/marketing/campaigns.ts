import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { problemOfResource } from '@shared/loaded';
import { Column, ProductLine } from '@shared/product-lines';
import { Records } from '@shared/record-dialog';
import { SwitchListApi } from '@shared/switch-list.api';
import { PromotionTable, Row } from './promotion-table';
import {
  PERCENT_OR_TAKA,
  Promotion,
  dhakaNow,
  momentOf,
  periodFields,
  wrongPeriod,
} from './promotions';

interface Campaign extends Promotion {
  id: number;
  name: string;
  isHome: boolean;
  imageUrl: string | null;
  products: number;
}

interface Details {
  campaign: Campaign;
  description: string;
  soonImageUrl: string | null;
  products: {
    product: ProductLine;
    discount: number;
    isPercent: boolean;
    left: number;
    mostPerOrder: number;
  }[];
}

const COLUMNS: Column[] = [
  { key: 'discount', label: 'promo.value', first: null, min: 0.01 },
  { key: 'isPercent', label: 'promo.unit', first: true, choices: PERCENT_OR_TAKA },
  { key: 'left', label: 'campaign.left', first: null, min: 0 },
  { key: 'mostPerOrder', label: 'campaign.most', first: 0, min: 0, max: 1000 },
];

@Component({
  selector: 'app-campaigns',
  imports: [MatButtonModule, MatIconModule, TranslatePipe, PromotionTable],
  template: `
    <div class="toolbar">
      <span class="fill"></span>
      <button matButton="filled" type="button" (click)="edit(null)">
        <mat-icon svgIcon="add" />
        {{ 'campaign.add' | translate }}
      </button>
    </div>
    <app-promotion-table
      none="campaign.none"
      worth="menu.products"
      [rows]="rows()"
      [problem]="problem()"
      (again)="campaigns.reload()"
      (edited)="edit($event)"
      (switched)="switch($event)"
      (removed)="remove($event)"
    />
  `,
})
export class Campaigns {
  private readonly api = inject(SwitchListApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);

  protected readonly campaigns = resource({
    loader: () => this.api.get<Campaign[]>('sale-campaigns'),
  });
  protected readonly problem = problemOfResource(this.campaigns);
  protected readonly rows = computed(() =>
    this.campaigns.hasValue()
      ? this.campaigns.value().map(x => ({
          ...x,
          notes: x.isHome ? [this.translate.instant('campaign.home_mark')] : [],
          worth: String(x.products),
        }))
      : null
  );

  protected async edit(row: Row | null) {
    let old: Details | null = null;
    try {
      if (row) old = await this.api.get<Details>(`sale-campaigns/${row.id}`);
    } catch (err) {
      return this.messages.error(err);
    }
    const campaign = old?.campaign;
    // What was left when the form was opened. Orders may take some of it while it is open.
    const before = new Map(old?.products.map(x => [x.product.productId, x.left]));
    const saved = await this.records.edit({
      title: row ? 'campaign.edit' : 'campaign.add',
      fields: [
        { key: 'name', label: 'promo.name', required: true, maxLength: 200 },
        { key: 'isHome', label: 'campaign.home', kind: 'switch' },
        ...periodFields<{ from: string; to: string }>(),
        {
          key: 'products',
          label: 'campaign.products',
          kind: 'products',
          required: true,
          columns: COLUMNS,
        },
        {
          key: 'picture',
          label: 'promo.picture',
          kind: 'picture',
          shape: 'banner',
          required: true,
          path: campaign?.imageUrl,
        },
        {
          key: 'soonPicture',
          label: 'campaign.soon_picture',
          kind: 'picture',
          shape: 'banner',
          path: old?.soonImageUrl,
        },
        { key: 'description', label: 'promo.description', kind: 'long', maxLength: 4000 },
      ],
      value: {
        name: campaign?.name ?? '',
        isHome: campaign?.isHome ?? true,
        from: campaign ? momentOf(campaign.from) : dhakaNow(),
        to: campaign ? momentOf(campaign.to) : dhakaNow(7),
        products: old?.products.map(({ product, ...own }) => ({ ...product, ...own })) ?? [],
        picture: null as string | null,
        soonPicture: null as string | null,
        description: old?.description ?? '',
      },
      check: x =>
        (x.products as ProductLine[]).some(p => p['isPercent'] && Number(p['discount']) > 100)
          ? 'promo.above_100'
          : wrongPeriod(x),
      save: x =>
        this.api.save(row ? `sale-campaigns/${row.id}` : 'sale-campaigns', !row, {
          ...x,
          products: (x.products as ProductLine[]).map(p => ({
            ...p,
            left: before.get(p.productId) === p['left'] ? null : p['left'],
          })),
        }),
    });
    if (!saved) return;
    this.messages.done(campaign?.isOn ? 'promo.saved' : 'promo.saved_off');
    this.campaigns.reload();
  }

  protected async switch(row: Row) {
    if (await this.api.switch(`sale-campaigns/${row.id}`, !row.isOn)) this.campaigns.reload();
  }

  protected async remove(row: Row) {
    if (await this.api.remove(`sale-campaigns/${row.id}`, row.name)) this.campaigns.reload();
  }
}

import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { problemOfResource } from '@shared/loaded';
import { Column, ProductLine } from '@shared/product-lines';
import { Records } from '@shared/record-dialog';
import { SwitchListApi } from '@shared/switch-list.api';
import { TakaPipe } from '@shared/taka.pipe';
import { PromotionTable, Row } from './promotion-table';
import { Promotion, dhakaNow, momentOf, periodFields, wrongPeriod } from './promotions';

interface Combo extends Promotion {
  id: number;
  name: string;
  code: string;
  price: number;
  regularPrice: number;
  imageUrl: string | null;
  pieces: number;
}

interface Details {
  combo: Combo;
  description: string;
  products: { product: ProductLine; quantity: number }[];
}

const COLUMNS: Column[] = [{ key: 'quantity', label: 'combo.pieces', first: 1, min: 1, max: 1000 }];
const taka = new TakaPipe();

@Component({
  selector: 'app-combos',
  imports: [MatButtonModule, MatIconModule, TranslatePipe, PromotionTable],
  template: `
    <div class="toolbar">
      <span class="fill"></span>
      <button matButton="filled" type="button" (click)="edit(null)">
        <mat-icon svgIcon="add" />
        {{ 'combo.add' | translate }}
      </button>
    </div>
    <app-promotion-table
      none="combo.none"
      worth="combo.price"
      [rows]="rows()"
      [problem]="problem()"
      (again)="combos.reload()"
      (edited)="edit($event)"
      (switched)="switch($event)"
      (removed)="remove($event)"
    />
  `,
})
export class Combos {
  private readonly api = inject(SwitchListApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);

  protected readonly combos = resource({ loader: () => this.api.get<Combo[]>('combo-deals') });
  protected readonly problem = problemOfResource(this.combos);
  protected readonly rows = computed(() =>
    this.combos.hasValue()
      ? this.combos.value().map(x => ({
          ...x,
          notes: [`${x.code} · ${this.translate.instant('combo.pieces')}: ${x.pieces}`],
          worth: taka.transform(x.price),
          worthNote: this.translate.instant('combo.regular', {
            amount: taka.transform(x.regularPrice),
          }),
        }))
      : null
  );

  protected async edit(row: Row | null) {
    let old: Details | null = null;
    try {
      if (row) old = await this.api.get<Details>(`combo-deals/${row.id}`);
    } catch (err) {
      return this.messages.error(err);
    }
    const combo = old?.combo;
    const saved = await this.records.edit({
      title: row ? 'combo.edit' : 'combo.add',
      fields: [
        { key: 'name', label: 'promo.name', required: true, maxLength: 200 },
        { key: 'price', label: 'combo.price', kind: 'number', required: true, min: 1 },
        ...periodFields<{ from: string; to: string }>(),
        {
          key: 'products',
          label: 'combo.products',
          kind: 'products',
          required: true,
          columns: COLUMNS,
        },
        { key: 'picture', label: 'promo.picture', kind: 'picture', path: combo?.imageUrl },
        { key: 'description', label: 'promo.description', kind: 'long', maxLength: 4000 },
      ],
      value: {
        name: combo?.name ?? '',
        price: combo?.price ?? null,
        from: combo ? momentOf(combo.from) : dhakaNow(),
        to: combo ? momentOf(combo.to) : dhakaNow(30),
        products: old?.products.map(x => ({ ...x.product, quantity: x.quantity })) ?? [],
        picture: null as string | null,
        description: old?.description ?? '',
      },
      check: wrongPeriod,
      save: x => this.api.save(row ? `combo-deals/${row.id}` : 'combo-deals', !row, x),
    });
    if (!saved) return;
    this.messages.done(combo?.isOn ? 'promo.saved' : 'promo.saved_off');
    this.combos.reload();
  }

  protected async switch(row: Row) {
    if (await this.api.switch(`combo-deals/${row.id}`, !row.isOn)) this.combos.reload();
  }

  protected async remove(row: Row) {
    if (await this.api.remove(`combo-deals/${row.id}`, row.name)) this.combos.reload();
  }
}

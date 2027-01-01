import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { problemOfResource } from '@shared/loaded';
import { Records } from '@shared/record-dialog';
import { SwitchListApi } from '@shared/switch-list.api';
import { TakaPipe } from '@shared/taka.pipe';
import { PromotionTable, Row } from './promotion-table';
import {
  PERCENT_OR_TAKA,
  Promotion,
  dhakaNow,
  momentOf,
  periodFields,
  wrongPeriod,
} from './promotions';

interface Offer extends Promotion {
  id: number;
  name: string;
  value: number;
  isPercent: boolean;
  most: number;
  minimumCart: number;
  isDelivery: boolean;
  description: string;
}

interface Worth {
  value: number;
  isPercent: boolean;
  most: number;
  minimumCart: number;
}

const taka = new TakaPipe();

export const worthOf = (x: Worth, translate: TranslateService) => ({
  worth: x.isPercent
    ? translate.instant('promo.of_percent', { value: x.value, most: taka.transform(x.most) })
    : taka.transform(x.value),
  worthNote: x.minimumCart
    ? translate.instant('promo.from_cart', { amount: taka.transform(x.minimumCart) })
    : '',
});

/** Discounts that an online order gets by itself once it is worth enough. */
@Component({
  selector: 'app-offers',
  imports: [MatButtonModule, MatIconModule, TranslatePipe, PromotionTable],
  template: `
    <div class="toolbar">
      <span class="muted">{{ 'offer.about' | translate }}</span>
      <span class="fill"></span>
      <button matButton="filled" type="button" (click)="edit(null)">
        <mat-icon svgIcon="add" />
        {{ 'offer.add' | translate }}
      </button>
    </div>
    <app-promotion-table
      none="offer.none"
      [rows]="rows()"
      [problem]="problem()"
      (again)="offers.reload()"
      (edited)="edit($event)"
      (switched)="switch($event)"
      (removed)="remove($event)"
    />
  `,
})
export class Offers {
  private readonly api = inject(SwitchListApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);

  protected readonly offers = resource({ loader: () => this.api.get<Offer[]>('offers') });
  protected readonly problem = problemOfResource(this.offers);
  protected readonly rows = computed(() =>
    this.offers.hasValue()
      ? this.offers.value().map(x => ({
          ...x,
          notes: [
            ...(x.isDelivery ? [this.translate.instant('offer.delivery')] : []),
            ...(x.description ? [x.description] : []),
          ],
          ...worthOf(x, this.translate),
        }))
      : null
  );

  protected async edit(row: Row | null) {
    const offer = this.offers.value()?.find(x => x.id === row?.id);
    const saved = await this.records.edit({
      title: offer ? 'offer.edit' : 'offer.add',
      fields: [
        { key: 'name', label: 'promo.name', required: true, maxLength: 150 },
        { key: 'minimumCart', label: 'promo.minimum', kind: 'number', required: true, min: 0 },
        { key: 'isDelivery', label: 'offer.on_delivery', kind: 'switch' },
        { key: 'value', label: 'promo.value', kind: 'number', required: true, min: 0.01 },
        {
          key: 'isPercent',
          label: 'promo.unit',
          kind: 'choice',
          choices: PERCENT_OR_TAKA,
          when: x => !x.isDelivery,
        },
        {
          key: 'most',
          label: 'promo.most',
          kind: 'number',
          required: true,
          min: 1,
          when: x => x.isPercent && !x.isDelivery,
        },
        ...periodFields<{ from: string; to: string }>(),
        { key: 'description', label: 'promo.description', kind: 'long', maxLength: 500 },
      ],
      value: {
        name: offer?.name ?? '',
        minimumCart: offer?.minimumCart ?? null,
        isDelivery: offer?.isDelivery ?? false,
        value: offer?.value ?? null,
        isPercent: offer?.isPercent ?? false,
        most: offer?.most || null,
        from: offer ? momentOf(offer.from) : dhakaNow(),
        to: offer ? momentOf(offer.to) : dhakaNow(30),
        description: offer?.description ?? '',
      },
      check: x =>
        x.isPercent && !x.isDelivery && Number(x.value) > 100 ? 'promo.above_100' : wrongPeriod(x),
      save: x =>
        this.api.save(offer ? `offers/${offer.id}` : 'offers', !offer, { ...x, most: x.most ?? 0 }),
    });
    if (!saved) return;
    this.messages.done(offer?.isOn ? 'promo.saved' : 'promo.saved_off');
    this.offers.reload();
  }

  protected async switch(row: Row) {
    if (await this.api.switch(`offers/${row.id}`, !row.isOn)) this.offers.reload();
  }

  protected async remove(row: Row) {
    if (await this.api.remove(`offers/${row.id}`, row.name)) this.offers.reload();
  }
}

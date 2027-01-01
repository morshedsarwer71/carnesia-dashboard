import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { problemOfResource } from '@shared/loaded';
import { Field, Records } from '@shared/record-dialog';
import { SwitchListApi } from '@shared/switch-list.api';
import { ShownList, ShownRow } from './shown-list';
import { Choice, Entry, Place } from './website.models';

interface Values {
  name: string;
  text: string;
  link: string;
  targetId: number | null;
  picture: string | null;
  widePicture: string | null;
}

/** The banners or texts of one place. */
@Component({
  selector: 'app-entries',
  imports: [MatButtonModule, MatIconModule, RouterLink, TranslatePipe, ShownList],
  template: `
    <div class="toolbar">
      <a matButton routerLink="/website/banners">
        <mat-icon svgIcon="arrow_back" />
        {{ 'site.all_places' | translate }}
      </a>
      <span class="fill"></span>
      <button matButton="filled" type="button" [disabled]="!place()" (click)="edit(null)">
        <mat-icon svgIcon="add" />
        {{ (texts() ? 'site.add_text' : 'site.add_banner') | translate }}
      </button>
    </div>
    <h2>{{ 'place.' + key() | translate }}</h2>
    <p class="muted">
      {{ 'place_about.' + key() | translate }}
      @if (place()?.showsOne) {
        {{ 'site.shows_one' | translate }}
      }
    </p>
    <app-shown-list
      none="site.empty"
      [rows]="rows()"
      [problem]="problem()"
      (again)="loaded.reload()"
      (edited)="edit($event)"
      (switched)="switch($event)"
      (removed)="remove($event)"
    />
  `,
  styles: `
    h2,
    p {
      margin: 0;
    }

    h2 {
      font-size: 20px;
    }
  `,
})
export class Entries {
  private readonly api = inject(SwitchListApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);

  readonly key = input.required<string>();
  private readonly path = computed(() => `website/places/${this.key()}/entries`);
  protected readonly loaded = resource({
    params: () => this.path(),
    loader: ({ params }) =>
      Promise.all([this.api.get<Place[]>('website/places'), this.api.get<Entry[]>(params)]),
  });
  protected readonly problem = problemOfResource(this.loaded);
  protected readonly place = computed(() =>
    this.loaded.hasValue() ? this.loaded.value()[0].find(x => x.key === this.key()) : undefined
  );
  protected readonly texts = computed(() => this.place()?.hasPicture === false);
  protected readonly rows = computed(() =>
    this.loaded.hasValue()
      ? this.loaded.value()[1].map(x => ({
          ...x,
          name: x.name ?? x.targetName ?? '',
          notes: [x.name ? x.targetName : null, x.link].filter(note => !!note) as string[],
        }))
      : null
  );

  protected async edit(row: ShownRow | null) {
    const place = this.place();
    if (!place) return;
    const old = this.loaded.value()![1].find(x => x.id === row?.id);
    let choices: Choice[] = [];
    try {
      if (place.target !== 'None')
        choices = await this.api.get<Choice[]>(`website/choices/${place.target}`);
    } catch (err) {
      return this.messages.error(err);
    }
    const texts = !place.hasPicture;
    const field = (wanted: boolean, one: Field<Values>) => (wanted ? [one] : []);
    const saved = await this.records.edit<Values>({
      title: texts ? 'site.text' : 'site.banner',
      fields: [
        ...field(place.target !== 'None', {
          key: 'targetId',
          label: 'target.' + place.target,
          kind: 'choice',
          required: true,
          choices: choices.map(x => ({ value: x.id, name: x.name })),
        }),
        ...field(place.hasName, {
          key: 'name',
          label: texts ? 'site.text' : 'promo.name',
          kind: texts ? 'long' : 'text',
          required: true,
          maxLength: 300,
        }),
        ...field(place.hasText, {
          key: 'text',
          label: 'promo.description',
          kind: 'long',
          maxLength: 1000,
        }),
        ...field(place.hasLink, {
          key: 'link',
          label: 'site.link',
          hint: 'site.link_hint',
          maxLength: 500,
        }),
        ...field(place.hasPicture, {
          key: 'picture',
          label: place.hasWidePicture
            ? 'site.phone_picture'
            : place.mayMove
              ? 'site.moving_picture'
              : 'promo.picture',
          kind: 'picture',
          shape: place.mayMove ? 'moving' : 'banner',
          required: true,
          path: old?.picture,
        }),
        ...field(place.hasWidePicture, {
          key: 'widePicture',
          label: 'site.wide_picture',
          kind: 'picture',
          shape: 'banner',
          required: true,
          path: old?.widePicture,
        }),
      ],
      value: {
        name: old?.name ?? '',
        text: old?.text ?? '',
        link: old?.link ?? '',
        targetId: choices.some(x => x.id === old?.targetId) ? old!.targetId : null,
        picture: null,
        widePicture: null,
      },
      save: x => this.api.save(row ? `${this.path()}/${row.id}` : this.path(), !row, x),
    });
    if (!saved) return;
    this.messages.done(old?.isShown ? 'promo.saved' : 'site.saved_hidden');
    this.loaded.reload();
  }

  protected async switch(row: ShownRow) {
    if (await this.api.switch(`${this.path()}/${row.id}`, !row.isShown)) this.loaded.reload();
  }

  protected async remove(row: ShownRow) {
    if (await this.api.remove(`${this.path()}/${row.id}`, row.name)) this.loaded.reload();
  }
}

import {
  Component,
  computed,
  effect,
  inject,
  input,
  resource,
  signal,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { PictureInput } from '@shared/picture-input';
import { SwitchListApi } from '@shared/switch-list.api';
import { Choice, Section } from './website.models';

interface TileDraft {
  /** Keeps the line while others are added and removed. */
  key: number;
  id: number | null;
  name: string;
  link: string;
  path: string | null;
  picture: string | null;
  isShown: boolean;
}

/** Columns and rows, as the website knows them. */
const LAYOUTS = ['2*2', '3*2', '4*2', '6*2', '8*2', '12*1'];

/** A section and all its pictures, saved together. */
@Component({
  selector: 'app-section-form',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    RouterLink,
    TranslatePipe,
    LoadProblem,
    PictureInput,
  ],
  template: `
    <div class="toolbar">
      <a matButton routerLink="/website/sections">
        <mat-icon svgIcon="arrow_back" />
        {{ 'site.sections' | translate }}
      </a>
    </div>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="loaded.reload()" />
    } @else if (!loaded.hasValue()) {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    } @else if (missing()) {
      <p class="muted">{{ 'site.gone' | translate }}</p>
    } @else {
      <form (submit)="$event.preventDefault(); save()">
        <div class="card fields">
          <mat-form-field appearance="outline">
            <mat-label>{{ 'site.section_name' | translate }}</mat-label>
            <input #box matInput maxlength="200" [value]="name()" (input)="set(name, box.value)" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>{{ 'site.layout' | translate }}</mat-label>
            <mat-select [value]="layout()" (valueChange)="set(layout, $event)">
              @for (one of layouts; track one) {
                <mat-option [value]="one">
                  {{
                    'site.layout_of'
                      | translate: { columns: one.split('*')[0], rows: one.split('*')[1] }
                  }}
                </mat-option>
              }
            </mat-select>
          </mat-form-field>
          @if (ofCampaign()) {
            <mat-form-field appearance="outline">
              <mat-label>{{ 'target.Campaign' | translate }}</mat-label>
              <mat-select [value]="targetId()" (valueChange)="set(targetId, $event)">
                @for (one of loaded.value()[1]; track one.id) {
                  <mat-option [value]="one.id">{{ one.name }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          } @else {
            <mat-slide-toggle [checked]="onHome()" (change)="set(onHome, $event.checked)">
              {{ 'site.on_home' | translate }}
            </mat-slide-toggle>
          }
        </div>

        @for (tile of tiles(); track tile.key; let i = $index) {
          <div class="card tile">
            <app-picture-input
              label="promo.picture"
              shape="banner"
              [path]="tile.path"
              (chosen)="change(i, { picture: $event })"
            />
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ 'promo.name' | translate }}</mat-label>
              <input
                #named
                matInput
                maxlength="200"
                [value]="tile.name"
                (input)="change(i, { name: named.value })"
              />
            </mat-form-field>
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ 'site.link' | translate }}</mat-label>
              <input
                #linked
                matInput
                maxlength="500"
                [value]="tile.link"
                (input)="change(i, { link: linked.value })"
              />
            </mat-form-field>
            <div class="do">
              @if (!ofCampaign()) {
                <mat-slide-toggle
                  [checked]="tile.isShown"
                  (change)="change(i, { isShown: $event.checked })"
                >
                  {{ 'product.' + (tile.isShown ? 'shown' : 'hidden') | translate }}
                </mat-slide-toggle>
              }
              <button
                matIconButton
                type="button"
                [attr.aria-label]="'delete_one' | translate: { name: tile.name }"
                (click)="drop(i)"
              >
                <mat-icon svgIcon="delete" />
              </button>
            </div>
          </div>
        }
        <div class="toolbar">
          <button matButton="outlined" type="button" (click)="add()">
            <mat-icon svgIcon="add" />
            {{ 'product.add_picture' | translate }}
          </button>
          <span class="fill"></span>
          <button matButton="filled" type="submit" [disabled]="saving()">
            {{ (saving() ? 'form.saving' : 'form.save') | translate }}
          </button>
        </div>
        @if (wrong()) {
          <p class="wrong" role="alert">{{ wrong() | translate }}</p>
        }
      </form>
    }
  `,
  styles: `
    form {
      display: grid;
      gap: var(--gap);
      max-width: 1000px;
    }

    .fields {
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
      gap: 4px 16px;
      align-items: center;
    }

    .tile {
      grid-template-columns: auto 1fr 1fr auto;
      gap: 12px 16px;
      align-items: center;
    }

    .do {
      display: flex;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
    }

    .wrong {
      margin: 0;
      color: var(--c3);
    }

    @media (width < 760px) {
      .tile {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class SectionForm {
  private readonly api = inject(SwitchListApi);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);

  readonly kind = input.required<string>();
  /** The id of a section, or `new`. */
  readonly id = input.required<string>();
  private readonly path = computed(() => `website/sections/${this.kind()}`);
  protected readonly ofCampaign = computed(() => this.kind() === 'campaigns');
  protected readonly layouts = LAYOUTS;

  protected readonly loaded = resource({
    params: () => ({ path: this.path(), choose: this.ofCampaign() }),
    loader: ({ params }) =>
      Promise.all([
        this.api.get<Section[]>(params.path),
        params.choose ? this.api.get<Choice[]>('website/choices/Campaign') : [],
      ]),
  });
  protected readonly problem = problemOfResource(this.loaded);
  private readonly old = computed(() =>
    this.loaded.hasValue()
      ? this.loaded.value()[0].find(x => String(x.id) === this.id())
      : undefined
  );
  protected readonly missing = computed(
    () => this.id() !== 'new' && this.loaded.hasValue() && !this.old()
  );

  protected readonly name = signal('');
  protected readonly layout = signal('4*2');
  protected readonly targetId = signal<number | null>(null);
  protected readonly onHome = signal(true);
  protected readonly tiles = signal<TileDraft[]>([]);
  protected readonly saving = signal(false);
  protected readonly wrong = signal('');
  private nextKey = 0;
  private changed = false;

  constructor() {
    effect(() => {
      const old = this.old();
      untracked(() => (old ? this.fill(old) : this.tiles().length || this.add()));
      this.changed = false;
    });
  }

  hasChanges = () => this.changed;

  private fill(old: Section) {
    this.name.set(old.name);
    this.layout.set(old.layout);
    this.targetId.set(old.targetId);
    this.onHome.set(old.onHome);
    this.tiles.set(
      old.tiles.map(x => ({
        key: this.nextKey++,
        id: x.id,
        name: x.name,
        link: x.link ?? '',
        path: x.picture,
        picture: null,
        isShown: x.isShown,
      }))
    );
  }

  protected set<T>(field: { set: (value: T) => void }, value: T) {
    field.set(value);
    this.changed = true;
  }

  protected change(index: number, part: Partial<TileDraft>) {
    this.set(
      this.tiles,
      this.tiles().map((x, i) => (i === index ? { ...x, ...part } : x))
    );
  }

  protected add() {
    const tile = { id: null, name: '', link: '', path: null, picture: null, isShown: true };
    this.set(this.tiles, [...this.tiles(), { key: this.nextKey++, ...tile }]);
  }

  protected drop(index: number) {
    this.set(
      this.tiles,
      this.tiles().filter((_, i) => i !== index)
    );
  }

  protected async save() {
    const tiles = this.tiles();
    this.wrong.set(
      !this.name().trim() || (this.ofCampaign() && !this.targetId())
        ? 'site.needs_name'
        : !tiles.length || tiles.some(x => !x.name.trim() || !(x.path || x.picture))
          ? 'site.needs_pictures'
          : ''
    );
    if (this.wrong() || this.saving()) return;
    const isNew = this.id() === 'new';
    this.saving.set(true);
    try {
      await this.api.save(isNew ? this.path() : `${this.path()}/${this.id()}`, isNew, {
        name: this.name(),
        layout: this.layout(),
        targetId: this.targetId(),
        onHome: this.onHome(),
        tiles: tiles.map(({ id, name, link, picture, isShown }) => ({
          id,
          name,
          link,
          picture,
          isShown,
        })),
      });
      this.changed = false;
      this.messages.done(this.old()?.isShown ? 'promo.saved' : 'site.saved_hidden');
      await this.router.navigateByUrl('/website/sections');
    } catch {
      // The interceptor has shown and logged the error. What was typed stays.
    } finally {
      this.saving.set(false);
    }
  }
}

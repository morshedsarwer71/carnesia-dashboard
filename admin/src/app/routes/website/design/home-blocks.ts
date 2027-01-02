import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';
import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { PictureInput } from '@shared/picture-input';
import { SwitchListApi } from '@shared/switch-list.api';
import { RichText } from '../rich-text';
import { Choice, Target } from '../website.models';
import { DesignStudio } from './design-studio';
import { BLOCK_KINDS, Block, BlockItem, kindOf, moved } from './look';

const SOURCES: Target[] = ['Category', 'Brand', 'Bunch', 'Campaign'];
const MOST = 40;

/** The home page from top to bottom: what stands on it, in which order, and what is in each part. */
@Component({
  selector: 'app-home-blocks',
  imports: [
    CdkDrag,
    CdkDragHandle,
    CdkDropList,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatSelectModule,
    MatSlideToggleModule,
    RouterLink,
    TranslatePipe,
    PictureInput,
    RichText,
  ],
  template: `
    <p class="muted">{{ 'design.blocks_about' | translate }}</p>
    <ol cdkDropList (cdkDropListDropped)="dropped($event)">
      @for (block of blocks(); track block.id; let i = $index) {
        @let kind = kindOf(block.kind);
        @let name = ('block.' + block.kind | translate) + (block.title ? ': ' + block.title : '');
        <li cdkDrag cdkDragLockAxis="y" [class.off]="!block.isShown">
          <div class="head">
            <span class="grip" cdkDragHandle aria-hidden="true">
              <mat-icon svgIcon="drag_indicator" />
            </span>
            <button
              class="name"
              type="button"
              [attr.aria-expanded]="open() === block.id"
              (click)="open.set(open() === block.id ? '' : block.id)"
            >
              <strong>{{ 'block.' + block.kind | translate }}</strong>
              @if (block.title) {
                <span class="muted">{{ block.title }}</span>
              }
            </button>
            <button
              matIconButton
              type="button"
              [disabled]="i === 0"
              [attr.aria-label]="'design.move_up' | translate: { name }"
              (click)="move(i, i - 1)"
            >
              <mat-icon svgIcon="arrow_upward" />
            </button>
            <button
              matIconButton
              type="button"
              [disabled]="i === blocks().length - 1"
              [attr.aria-label]="'design.move_down' | translate: { name }"
              (click)="move(i, i + 1)"
            >
              <mat-icon class="down" svgIcon="arrow_upward" />
            </button>
            <mat-slide-toggle
              [checked]="block.isShown"
              [aria-label]="name"
              (change)="change(block, { isShown: $event.checked })"
            />
          </div>

          @if (open() === block.id) {
            <div class="inside">
              <p class="muted">
                {{ 'block_about.' + block.kind | translate }}
                @if (kind.from) {
                  <a [routerLink]="kind.from">{{ 'design.change_there' | translate }}</a>
                }
              </p>
              <div class="fields">
                @if (kind.title) {
                  <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>{{ 'design.block_title' | translate }}</mat-label>
                    <input
                      #title
                      matInput
                      maxlength="120"
                      [value]="block.title ?? ''"
                      (input)="change(block, { title: title.value })"
                    />
                  </mat-form-field>
                }
                @if (kind.count) {
                  <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>{{ 'design.count' | translate }}</mat-label>
                    <input
                      #count
                      matInput
                      type="number"
                      min="1"
                      max="24"
                      [value]="block.count ?? kind.count"
                      (change)="change(block, { count: clamp(count.valueAsNumber) })"
                    />
                  </mat-form-field>
                }
                @if (kind.has === 'products') {
                  <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>{{ 'design.source' | translate }}</mat-label>
                    <mat-select
                      [value]="block.source"
                      (valueChange)="change(block, { source: $event, sourceId: null })"
                    >
                      @for (one of sources; track one) {
                        <mat-option [value]="one">{{ 'target.' + one | translate }}</mat-option>
                      }
                    </mat-select>
                  </mat-form-field>
                  <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>{{ 'target.' + block.source | translate }}</mat-label>
                    <mat-select
                      [value]="block.sourceId"
                      (valueChange)="change(block, { sourceId: $event })"
                    >
                      @for (one of choices.value(); track one.id) {
                        <mat-option [value]="one.id">{{ one.name }}</mat-option>
                      }
                    </mat-select>
                  </mat-form-field>
                }
                @if (kind.has === 'picture' || kind.has === 'text') {
                  <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>{{ 'design.link' | translate }}</mat-label>
                    <input
                      #link
                      matInput
                      maxlength="500"
                      list="site-pages"
                      [value]="block.link ?? ''"
                      (input)="change(block, { link: link.value })"
                    />
                  </mat-form-field>
                }
              </div>
              @if (kind.has === 'picture') {
                <app-picture-input
                  label="promo.picture"
                  shape="banner"
                  [path]="studio.pictureOf(block.picture)"
                  (chosen)="picture(block, $event)"
                />
              }
              @if (kind.has === 'text') {
                <app-rich-text
                  label="site.text"
                  [value]="block.text ?? ''"
                  (changed)="change(block, { text: $event })"
                />
              }
              @if (kind.has === 'items') {
                @for (item of block.items; track $index; let n = $index) {
                  <div class="item">
                    @if (block.kind === 'Promises') {
                      <app-picture-input
                        label="promo.picture"
                        shape="logo"
                        [path]="studio.pictureOf(item.picture)"
                        (chosen)="itemPicture(block, n, $event)"
                      />
                    }
                    <mat-form-field appearance="outline" subscriptSizing="dynamic">
                      <mat-label>
                        {{
                          (block.kind === 'Questions' ? 'design.question' : 'design.block_title')
                            | translate
                        }}
                      </mat-label>
                      <input
                        #first
                        matInput
                        maxlength="200"
                        [value]="item.title"
                        (input)="changeItem(block, n, { title: first.value })"
                      />
                    </mat-form-field>
                    <mat-form-field appearance="outline" subscriptSizing="dynamic">
                      <mat-label>
                        {{
                          (block.kind === 'Questions' ? 'design.answer' : 'site.text') | translate
                        }}
                      </mat-label>
                      <textarea
                        #second
                        matInput
                        rows="2"
                        maxlength="2000"
                        [value]="item.text ?? ''"
                        (input)="changeItem(block, n, { text: second.value })"
                      ></textarea>
                    </mat-form-field>
                    <button
                      matIconButton
                      type="button"
                      [attr.aria-label]="'delete_one' | translate: { name: item.title }"
                      (click)="change(block, { items: without(block.items, n) })"
                    >
                      <mat-icon svgIcon="delete" />
                    </button>
                  </div>
                }
                @if (block.items.length < 20) {
                  <button
                    matButton
                    type="button"
                    (click)="
                      change(block, {
                        items: [...block.items, { title: '', text: null, picture: null }],
                      })
                    "
                  >
                    <mat-icon svgIcon="add" />
                    {{ 'design.add_item' | translate }}
                  </button>
                }
              }
              <button class="drop" matButton type="button" (click)="drop(block)">
                <mat-icon svgIcon="delete" />
                {{ 'design.take_off' | translate }}
              </button>
            </div>
          }
        </li>
      }
    </ol>
    @if (blocks().length < most) {
      <button class="add" matButton="outlined" type="button" [matMenuTriggerFor]="kinds">
        <mat-icon svgIcon="add" />
        {{ 'design.add_block' | translate }}
      </button>
    }
    <mat-menu #kinds>
      @for (one of addable(); track one.kind) {
        <button mat-menu-item type="button" (click)="add(one.kind)">
          {{ 'block.' + one.kind | translate }}
        </button>
      }
    </mat-menu>
  `,
  styles: `
    :host {
      display: grid;
      gap: 12px;
      justify-items: start;
    }

    ol {
      display: grid;
      gap: 8px;
      width: 100%;
      padding: 0;
      margin: 0;
      list-style: none;
    }

    li {
      background: var(--pan);
      border: 1px solid var(--line);
      border-radius: min(var(--radius), 12px);
    }

    .off .name {
      opacity: 0.55;
    }

    .head {
      display: flex;
      align-items: center;
      padding-inline-end: 12px;
    }

    .grip {
      display: grid;
      place-content: center;
      width: 40px;
      min-height: 48px;
      color: var(--mut);
      cursor: grab;
    }

    .name {
      display: grid;
      flex: 1;
      min-width: 0;
      min-height: 52px;
      align-content: center;
      font: inherit;
      color: inherit;
      text-align: start;
      overflow-wrap: anywhere;
      cursor: pointer;
      background: none;
      border: 0;
    }

    .down {
      rotate: 180deg;
    }

    .inside {
      display: grid;
      gap: 12px;
      justify-items: start;
      padding: 12px 16px 16px;
      border-top: 1px solid var(--line);
    }

    .inside > app-rich-text {
      width: 100%;
    }

    .fields {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
      gap: 10px 12px;
      width: 100%;
    }

    .item {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
      width: 100%;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--line);
    }

    .item mat-form-field {
      flex: 1 1 200px;
    }

    .drop {
      color: var(--c3);
    }

    .cdk-drag-preview {
      box-shadow: 0 6px 20px rgb(0 0 0 / 0.2);
    }

    .cdk-drag-placeholder {
      opacity: 0.4;
    }
  `,
})
export class HomeBlocks {
  protected readonly studio = inject(DesignStudio);
  private readonly api = inject(SwitchListApi);
  protected readonly kindOf = kindOf;
  protected readonly sources = SOURCES;
  protected readonly most = MOST;
  protected readonly blocks = computed(() => this.studio.look()!.blocks);
  /** The id of the one whose fields are shown. */
  protected readonly open = signal('');
  protected readonly addable = computed(() =>
    BLOCK_KINDS.filter(x => !x.once || !this.blocks().some(y => y.kind === x.kind))
  );

  private readonly source = computed(
    () => this.blocks().find(x => x.id === this.open() && x.kind === 'Products')?.source
  );
  protected readonly choices = resource({
    params: () => this.source(),
    loader: ({ params }) => this.api.get<Choice[]>(`website/choices/${params}`),
    defaultValue: [],
  });

  protected clamp = (count: number) => Math.min(24, Math.max(1, Math.round(count || 1)));
  protected without = <T>(list: T[], index: number) => list.filter((_, i) => i !== index);

  protected move = (from: number, to: number) =>
    this.studio.change({ blocks: moved(this.blocks(), from, to) });
  protected dropped = (drop: CdkDragDrop<unknown>) =>
    this.move(drop.previousIndex, drop.currentIndex);

  /** Looks the block up again, because it may have changed while a picture was sent. */
  protected change = ({ id }: Block, part: Partial<Block>) =>
    this.studio.change({ blocks: this.blocks().map(x => (x.id === id ? { ...x, ...part } : x)) });

  protected changeItem(block: Block, index: number, part: Partial<BlockItem>) {
    const items = this.blocks().find(x => x.id === block.id)?.items ?? [];
    this.change(block, { items: items.map((x, i) => (i === index ? { ...x, ...part } : x)) });
  }

  protected drop = ({ id }: Block) =>
    this.studio.change({ blocks: this.blocks().filter(x => x.id !== id) });

  protected add(kind: string) {
    const id = `b${Date.now().toString(36)}`;
    const block: Block = {
      id,
      kind,
      isShown: true,
      title: null,
      count: null,
      source: kind === 'Products' ? 'Category' : 'None',
      sourceId: null,
      picture: null,
      link: null,
      text: null,
      items: kindOf(kind).has === 'items' ? [{ title: '', text: null, picture: null }] : [],
    };
    this.studio.change({ blocks: [...this.blocks(), block] });
    this.open.set(id);
  }

  protected async picture(block: Block, base64: string) {
    const picture = await this.studio.upload(base64);
    if (picture) this.change(block, { picture });
  }

  protected async itemPicture(block: Block, index: number, base64: string) {
    const picture = await this.studio.upload(base64);
    if (picture) this.changeItem(block, index, { picture });
  }
}

import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { ProductLine } from '@shared/product-lines';
import { shrinkPicture } from '@shared/shrink-picture';
import { SwitchListApi } from '@shared/switch-list.api';
import { ProductsApi } from '../products.api';
import { skusOf } from './sku-of-file';

type State = 'waiting' | 'working' | 'done' | 'no_product' | 'unreadable' | 'failed';

interface Line {
  file: File;
  product: string;
  state: State;
}

const COLOURS: Record<State, string> = {
  waiting: 'mut',
  working: 'c2',
  done: 'c4',
  no_product: 'c3',
  unreadable: 'c3',
  failed: 'c3',
};

/** Pictures of many products at once. The name of each file says which product it is. */
@Component({
  selector: 'app-picture-import',
  imports: [MatButtonModule, MatIconModule, TranslatePipe],
  template: `
    <div class="card">
      <p>{{ 'picture_import.about' | translate }}</p>
      <p class="muted">{{ 'picture_import.example' | translate }}</p>
      <div>
        <button matButton="filled" type="button" [disabled]="busy()" (click)="file.click()">
          <mat-icon svgIcon="add_photo_alternate" />
          {{ 'picture_import.choose' | translate }}
        </button>
        <input
          #file
          class="cdk-visually-hidden"
          type="file"
          multiple
          accept="image/*"
          tabindex="-1"
          aria-hidden="true"
          (change)="take(file)"
        />
      </div>
    </div>
    @if (lines().length) {
      <p role="status">
        {{ 'picture_import.count' | translate: { done: done(), all: lines().length } }}
      </p>
      <div class="table-box">
        <table class="table">
          <tbody>
            @for (line of lines(); track $index) {
              <tr>
                <td>
                  {{ line.file.name }}
                  @if (line.product) {
                    <small class="muted">{{ line.product }}</small>
                  }
                </td>
                <td>
                  <span class="pill" [style.--k]="'var(--' + colours[line.state] + ')'">
                    {{ 'picture_import.' + line.state | translate }}
                  </span>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: `
    p {
      margin: 0;
    }

    td:first-child {
      overflow-wrap: anywhere;
    }

    small {
      display: block;
    }
  `,
})
export class PictureImport {
  private readonly api = inject(SwitchListApi);
  private readonly products = inject(ProductsApi);
  private readonly messages = inject(MessageService);

  protected readonly colours = COLOURS;
  protected readonly lines = signal<Line[]>([]);
  protected readonly busy = signal(false);
  protected readonly done = computed(() => this.lines().filter(x => x.state === 'done').length);

  hasChanges = () => this.busy();

  protected async take(box: HTMLInputElement) {
    // By name, so that the first picture of a product stays the first.
    const files = [...(box.files ?? [])].sort((a, b) =>
      a.name.localeCompare(b.name, 'en', { numeric: true })
    );
    box.value = '';
    if (!files.length) return;
    this.lines.set(files.map(file => ({ file, product: '', state: 'waiting' })));
    this.busy.set(true);
    for (let i = 0; i < files.length; i++) await this.send(i, files[i]);
    this.busy.set(false);
    this.messages.done('picture_import.finished', { done: this.done(), all: files.length });
  }

  private async send(index: number, file: File) {
    const set = (part: Partial<Line>) =>
      this.lines.update(all => all.map((x, i) => (i === index ? { ...x, ...part } : x)));
    set({ state: 'working' });
    try {
      const product = await this.find(file.name);
      if (!product) return set({ state: 'no_product' });
      set({ product: product.productName });
      let picture: string;
      try {
        picture = await shrinkPicture(file);
      } catch (err) {
        console.error('The picture could not be read', err);
        return set({ state: 'unreadable' });
      }
      await this.products.addPictures(product.productId, [
        { base64Attch: picture, altImageName: product.productName },
      ]);
      set({ state: 'done' });
    } catch (err) {
      console.error('The picture was not added', err);
      set({ state: 'failed' });
    }
  }

  private async find(name: string): Promise<ProductLine | null> {
    for (const sku of skusOf(name)) {
      const found = await this.api.get<ProductLine[]>('products/choices', { text: sku });
      const same = (x: string) => x.toLowerCase() === sku.toLowerCase();
      const product = found.find(x => same(x.sku) || same(x.productCode));
      if (product) return product;
    }
    return null;
  }
}

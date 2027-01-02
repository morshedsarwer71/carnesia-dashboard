import { Component, computed, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { DesignStudio } from './design-studio';
import { on } from './look';

const FONTS: Record<string, string> = {
  Figtree: 'Figtree, Inter Variable',
  Inter: 'Inter Variable',
  Nunito: 'Nunito Variable',
  Montserrat: 'Montserrat, Nunito Variable',
  Playfair: 'Playfair Display, Georgia, serif',
};
const CORNERS: Record<string, string> = { Round: '14px', Soft: '6px', Sharp: '0' };
const PRODUCT_BLOCKS = ['NewProducts', 'Products', 'Deals', 'Combos', 'Campaigns'];

/** A small drawing of the home page that follows every change at once. What it looks like for real, the website shows. */
@Component({
  selector: 'app-look-preview',
  imports: [TranslatePipe],
  template: `
    @let now = studio.look()!;
    <p class="muted">{{ 'design.sketch' | translate }}</p>
    <div
      class="site"
      aria-hidden="true"
      [style.--brand]="now.brandColor"
      [style.--on-brand]="on(now.brandColor)"
      [style.--sale]="now.saleColor"
      [style.--accent]="now.accentColor"
      [style.--text]="now.textColor"
      [style.--page]="now.pageColor"
      [style.--soft]="now.softColor"
      [style.--header]="now.headerColor"
      [style.--on-header]="on(now.headerColor)"
      [style.--footer]="now.footerColor"
      [style.--on-footer]="on(now.footerColor)"
      [style.--corner]="corner()"
      [style.fontFamily]="fonts[now.font]"
    >
      @if (now.hasTopBar) {
        <div class="bar">{{ now.slogan || now.name }}</div>
      }
      <header>
        <div class="first">
          @if (studio.pictureOf(now.logo); as logo) {
            <img class="logo" [src]="logo" alt="" />
          } @else {
            <strong [style.fontFamily]="fonts[now.headingFont]">{{ now.name }}</strong>
          }
          <span class="search"></span>
        </div>
        <nav>
          @for (one of now.menu; track $index) {
            <span>{{ one.name }}</span>
          }
        </nav>
      </header>
      <main>
        @for (block of shown(); track block.id) {
          <section>
            @if (block.title) {
              <b [style.fontFamily]="fonts[now.headingFont]">{{ block.title }}</b>
            }
            @if (products.includes(block.kind)) {
              <div class="products">
                @for (n of [1, 2, 3]; track n) {
                  <div class="product">
                    <i>
                      @if (n === 1) {
                        <em>−20%</em>
                      }
                    </i>
                    <span class="button">{{ 'design.sketch_button' | translate }}</span>
                  </div>
                }
              </div>
            } @else if (block.kind === 'Categories' || block.kind === 'Brands') {
              <div class="circles">
                @for (n of [1, 2, 3, 4, 5]; track n) {
                  <i></i>
                }
              </div>
            } @else if (studio.pictureOf(block.picture); as picture) {
              <img class="wide" [src]="picture" alt="" />
            } @else {
              <div class="banner">{{ 'block.' + block.kind | translate }}</div>
            }
          </section>
        }
      </main>
      <footer>
        <strong>{{ now.name }}</strong>
        @for (group of now.footerColumns; track $index) {
          <span>{{ group.title }}</span>
        }
      </footer>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 8px;
    }

    .site {
      overflow: hidden;
      font-size: 12px;
      color: var(--text);
      background: var(--page);
      border: 1px solid var(--line);
      border-radius: 12px;
    }

    .bar {
      padding: 5px 12px;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--text);
      white-space: nowrap;
      background: color-mix(in srgb, var(--brand) 9%, var(--page));
    }

    header {
      color: var(--on-header);
      background: var(--header);
      border-bottom: 1px solid color-mix(in srgb, currentColor 12%, transparent);
    }

    .first,
    nav,
    .products,
    .circles,
    footer {
      display: flex;
      gap: 10px;
      align-items: center;
    }

    .first {
      padding: 10px 12px 6px;
      font-size: 15px;
    }

    .logo {
      max-width: 110px;
      height: 26px;
      object-fit: contain;
    }

    .search {
      flex: 1;
      height: 22px;
      background: color-mix(in srgb, currentColor 7%, transparent);
      border-radius: var(--corner);
    }

    nav {
      min-height: 26px;
      padding: 0 12px 6px;
      overflow: hidden;
      white-space: nowrap;
    }

    main {
      display: grid;
      gap: 14px;
      max-height: 440px;
      padding: 12px;
      overflow-y: auto;
    }

    section {
      display: grid;
      gap: 6px;
    }

    .banner {
      display: grid;
      place-items: center;
      min-height: 44px;
      background: var(--soft);
      border-radius: var(--corner);
    }

    .wide {
      width: 100%;
      max-height: 90px;
      object-fit: cover;
      border-radius: var(--corner);
    }

    .product {
      display: grid;
      flex: 1;
      gap: 6px;
    }

    .product i {
      display: block;
      height: 48px;
      padding: 5px;
      background: var(--soft);
      border-radius: var(--corner);
    }

    em {
      padding: 1px 5px;
      font-size: 10px;
      font-style: normal;
      color: #fff;
      background: var(--sale);
      border-radius: 99px;
    }

    .button {
      padding: 4px;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--on-brand);
      text-align: center;
      white-space: nowrap;
      background: var(--brand);
      border-radius: var(--corner);
    }

    .circles {
      justify-content: space-around;
    }

    .circles i {
      width: 34px;
      height: 34px;
      background: color-mix(in srgb, var(--brand) 12%, var(--page));
      border-radius: 50%;
    }

    footer {
      flex-wrap: wrap;
      padding: 12px;
      color: var(--on-footer);
      background: var(--footer);
    }
  `,
})
export class LookPreview {
  protected readonly studio = inject(DesignStudio);
  protected readonly fonts = FONTS;
  protected readonly products = PRODUCT_BLOCKS;
  protected readonly on = on;
  protected readonly corner = computed(() => CORNERS[this.studio.look()!.corners]);
  protected readonly shown = computed(() => this.studio.look()!.blocks.filter(x => x.isShown));
}

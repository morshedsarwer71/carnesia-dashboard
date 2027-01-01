import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  numberAttribute,
  resource,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { PaginatorTexts } from '@shared/paginator-texts';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { TakaPipe } from '@shared/taka.pipe';
import { firstValueFrom } from 'rxjs';
import { ProductQuery, ProductsApi } from '../products.api';
import { ProductListItem } from '../products.models';

const LOW_STOCK = 10;
const SEARCH_DELAY = 300;

/** An address may hold anything, so what is no number counts as not given. */
const wholeNumber = (value: unknown) => {
  const number = numberAttribute(value, 0);
  return Number.isInteger(number) && number > 0 ? number : null;
};

/** The filters live in the address, so the back button and a shared link keep them. */
@Component({
  selector: 'app-product-list',
  imports: [
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatPaginatorModule,
    MatSelectModule,
    TranslatePipe,
    PictureUrlPipe,
    TakaPipe,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  templateUrl: './product-list.html',
  styleUrl: './product-list.scss',
})
export class ProductList {
  private readonly api = inject(ProductsApi);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);

  readonly text = input('', { transform: (x?: string) => x ?? '' });
  readonly brand = input(null, { transform: wholeNumber });
  readonly published = input<string>();
  readonly page = input(1, { transform: (x: unknown) => wholeNumber(x) ?? 1 });
  readonly size = input(25, { transform: (x: unknown) => Math.min(wholeNumber(x) ?? 25, 100) });

  protected readonly canPublish = this.auth.can('products.publish');
  protected readonly canDelete = this.auth.can('products.delete');

  private readonly query = computed<ProductQuery>(() => ({
    text: this.text(),
    brandId: this.brand(),
    published: { yes: true, no: false }[this.published() ?? ''] ?? null,
    page: this.page(),
    pageSize: this.size(),
  }));
  protected readonly list = this.api.listResource(this.query);
  protected readonly brands = resource({ loader: this.api.brands });

  /** The rows before stay on the page while the next ones load. */
  protected readonly rows = linkedSignal<ProductListItem[] | undefined, ProductListItem[]>({
    source: () => (this.list.hasValue() ? this.list.value() : undefined),
    computation: (now, before) => now ?? before?.value ?? [],
  });
  protected readonly total = linkedSignal<number | null, number>({
    source: () => {
      const count = this.list.headers()?.get('X-Total-Count');
      return count == null ? null : Number(count);
    },
    computation: (now, before) => now ?? before?.value ?? 0,
  });
  protected readonly problem = computed(() => {
    const error = this.list.error();
    return error ? this.messages.textOf(error) : '';
  });
  protected readonly filtered = computed(
    () => !!this.text() || this.brand() !== null || !!this.published()
  );

  private typing?: ReturnType<typeof setTimeout>;

  constructor() {
    // Deleting the last line of the last page leaves a page that no longer exists.
    effect(() => {
      const last = Math.max(1, Math.ceil(this.total() / this.size()));
      if (this.list.hasValue() && this.page() > last) this.show({ page: last }, true);
    });
  }

  protected stockLevel(stock: number) {
    return stock <= 0 ? 'out' : stock < LOW_STOCK ? 'low' : 'in';
  }

  protected search(text: string) {
    clearTimeout(this.typing);
    this.typing = setTimeout(
      () => this.show({ text: text.trim() || null, page: null }, true),
      SEARCH_DELAY
    );
  }

  protected filter(change: { brand?: number | null; published?: string | null }) {
    this.show({ ...change, page: null });
  }

  protected turn({ pageIndex, pageSize }: PageEvent) {
    const page = pageSize === this.size() ? pageIndex + 1 : 1;
    this.show({ page: page === 1 ? null : page, size: pageSize === 25 ? null : pageSize });
  }

  protected async togglePublished(product: ProductListItem) {
    if (!(await this.done(this.api.togglePublished(product.productId)))) return;
    this.messages.done(product.isPublish ? 'product.now_hidden' : 'product.now_shown', {
      name: product.productName,
    });
    this.list.reload();
  }

  protected async remove(product: ProductListItem) {
    const question = {
      text: 'product.ask_delete',
      params: { name: product.productName },
      yes: 'delete',
    };
    if (!(await firstValueFrom(this.confirm.ask(question)))) return;
    if (!(await this.done(this.api.delete(product.productId)))) return;
    this.messages.done('product.deleted', { name: product.productName });
    this.list.reload();
  }

  private show(queryParams: Record<string, unknown>, replaceUrl = false) {
    void this.router.navigate(['/products'], {
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }

  /** The error itself has been shown by the interceptor. */
  private done(work: Promise<unknown>) {
    return work.then(
      () => true,
      () => false
    );
  }
}

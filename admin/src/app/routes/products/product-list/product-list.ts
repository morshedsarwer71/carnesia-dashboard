import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { PagedList, asNumber, asPage, asPageSize, asText } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { StockPill } from '@shared/stock-pill';
import { TakaPipe } from '@shared/taka.pipe';
import { firstValueFrom } from 'rxjs';
import { ProductQuery, ProductsApi } from '../products.api';
import { ProductListItem } from '../products.models';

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
    StockPill,
    TakaPipe,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  templateUrl: './product-list.html',
  styleUrl: './product-list.scss',
})
export class ProductList {
  private readonly api = inject(ProductsApi);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);

  readonly text = input('', { transform: asText });
  readonly brand = input(null, { transform: asNumber });
  readonly published = input<string>();
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly canPublish = this.auth.can('products.publish');
  protected readonly canDelete = this.auth.can('products.delete');

  private readonly query = computed<ProductQuery>(() => ({
    text: this.text(),
    brandId: this.brand(),
    published: { yes: true, no: false }[this.published() ?? ''] ?? null,
    page: this.page(),
    pageSize: this.size(),
  }));
  protected readonly list = new PagedList(this.api.listResource(this.query), this.page, this.size);
  protected readonly brands = resource({ loader: this.api.brands });

  protected readonly filtered = computed(
    () => !!this.text() || this.brand() !== null || !!this.published()
  );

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

  /** The error itself has been shown by the interceptor. */
  private done(work: Promise<unknown>) {
    return work.then(
      () => true,
      () => false
    );
  }
}

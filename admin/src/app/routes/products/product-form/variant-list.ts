import { Component, computed, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { TakaPipe } from '@shared/taka.pipe';
import { ProductsApi } from '../products.api';
import { ProductListItem } from '../products.models';

/** The other colours and sizes of the product that is open. */
@Component({
  selector: 'app-variant-list',
  imports: [MatButtonModule, MatIconModule, RouterLink, TranslatePipe, TakaPipe],
  templateUrl: './variant-list.html',
  styleUrl: './variant-list.scss',
})
export class VariantList {
  private readonly api = inject(ProductsApi);
  private readonly messages = inject(MessageService);

  readonly variants = input.required<ProductListItem[]>();
  readonly current = input.required<number>();
  /** Gives the ids that are on the website from now on. */
  readonly shown = output<number[]>();

  protected readonly canPublish = inject(AuthService).can('products.publish');
  protected readonly hidden = computed(() => this.variants().filter(x => !x.isPublish));
  protected readonly busy = signal(false);

  protected label(x: ProductListItem) {
    return [x.colorName, x.size].filter(part => part).join(', ') || x.productName;
  }

  protected async showAll() {
    const hidden = this.hidden();
    this.busy.set(true);
    try {
      await this.api.publish(hidden);
      this.messages.done('variant.all_shown');
      this.shown.emit(hidden.map(x => x.productId));
    } catch {
      // The interceptor has shown and logged the error.
    } finally {
      this.busy.set(false);
    }
  }
}

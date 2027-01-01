import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { shrinkPicture } from '@shared/shrink-picture';
import { TakaPipe } from '@shared/taka.pipe';
import { ProductsApi } from '../products.api';
import { Product } from '../products.models';
import { HasChanges } from './ask-before-leaving';
import {
  EMPTY_FORM,
  categoryOptions,
  detailsFit,
  detailsToSend,
  hasFormatting,
  pickOf,
  salesPrice,
  toFields,
  toForm,
} from './product-mapping';

const COUNTRIES = [
  ...['Bangladesh', 'China', 'France', 'Germany', 'India', 'Indonesia', 'Italy', 'Japan'],
  ...['Malaysia', 'Pakistan', 'Poland', 'Singapore', 'South Korea', 'Spain', 'Thailand'],
  ...['Turkey', 'United Arab Emirates', 'United Kingdom', 'United States', 'Vietnam'],
];

/** Adds a simple product, or changes any product. */
@Component({
  selector: 'app-product-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
    PictureUrlPipe,
    TakaPipe,
  ],
  templateUrl: './product-form.html',
  styleUrl: './product-form.scss',
  host: { '(window:beforeunload)': 'warnBeforeClosing($event)' },
})
export class ProductForm implements HasChanges {
  private readonly api = inject(ProductsApi);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly build = inject(NonNullableFormBuilder);

  /** From the address. Missing for a new product. */
  readonly id = input<string>();

  protected readonly countries = COUNTRIES;
  protected readonly units = ['mg', 'g', 'kg', 'ml', 'l'];

  protected readonly data = resource({
    params: () => ({ id: this.id() }),
    loader: async ({ params: { id } }) => {
      const [brands, tree, product] = await Promise.all([
        this.api.brands(),
        this.api.categories(),
        id ? this.api.get(Number(id)) : undefined,
      ]);
      if (product === null) throw new Error(this.translate.instant('product.not_found'));
      return { brands, categories: categoryOptions(tree), product };
    },
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return !error
      ? ''
      : error instanceof HttpErrorResponse
        ? this.messages.textOf(error)
        : error.message;
  });
  protected readonly product = computed<Product | undefined>(() =>
    this.data.hasValue() ? this.data.value().product : undefined
  );
  protected readonly formatted = computed(() => {
    const product = this.product();
    return !!product && hasFormatting(product);
  });

  protected readonly form = this.build.group({
    name: [EMPTY_FORM.name, Validators.required],
    sku: [EMPTY_FORM.sku, Validators.required],
    brandId: [EMPTY_FORM.brandId, Validators.required],
    origin: [EMPTY_FORM.origin, Validators.required],
    categories: [EMPTY_FORM.categories, Validators.required],
    mrp: [EMPTY_FORM.mrp, [Validators.required, Validators.min(0.01)]],
    discount: [EMPTY_FORM.discount, Validators.min(0)],
    isPercent: [EMPTY_FORM.isPercent],
    vat: [EMPTY_FORM.vat, Validators.min(0)],
    size: [EMPTY_FORM.size],
    weight: [EMPTY_FORM.weight, [Validators.required, Validators.min(0)]],
    uom: [EMPTY_FORM.uom, Validators.required],
    dimension: [EMPTY_FORM.dimension],
    shelfLife: [EMPTY_FORM.shelfLife, [Validators.min(0), Validators.pattern(/^\d*$/)]],
    points: [EMPTY_FORM.points, [Validators.min(0), Validators.pattern(/^\d*$/)]],
    isNewArrival: [EMPTY_FORM.isNewArrival],
    description: [EMPTY_FORM.description],
    details: [EMPTY_FORM.details, detailsFit],
    metaTitle: [EMPTY_FORM.metaTitle],
    metaTags: [EMPTY_FORM.metaTags],
    searchTags: [EMPTY_FORM.searchTags],
    metaDescription: [EMPTY_FORM.metaDescription],
  });
  private readonly value = toSignal(this.form.valueChanges);
  protected readonly price = computed(() => {
    this.value();
    return salesPrice(this.form.getRawValue());
  });

  /** New pictures in base64, sent when the form is saved. */
  protected readonly added = signal<string[]>([]);
  private readonly removed = signal<number[]>([]);
  private readonly deleted = new Set<number>();
  protected readonly kept = computed(() =>
    (this.product()?.images ?? []).filter(x => !this.removed().includes(x.id))
  );
  private readonly pictureCount = computed(() => this.kept().length + this.added().length);

  protected readonly tried = signal(false);
  protected readonly pictureMissing = computed(() => this.tried() && this.pictureCount() === 0);
  protected readonly saving = signal(false);
  protected readonly readingPictures = signal(false);
  private saved = false;
  /** Kept when the second step fails, so that trying again does not add it twice. */
  private newParentId?: number;

  constructor() {
    effect(() => {
      const product = this.product();
      if (product) this.form.reset(toForm(product));
    });
  }

  hasChanges() {
    return !this.saved && (this.form.dirty || this.added().length + this.removed().length > 0);
  }

  protected warnBeforeClosing(event: BeforeUnloadEvent) {
    if (this.hasChanges()) event.preventDefault();
  }

  protected async addPictures(box: HTMLInputElement) {
    const files = [...(box.files ?? [])];
    box.value = '';
    this.readingPictures.set(true);
    for (const file of files) {
      try {
        const small = await shrinkPicture(file);
        this.added.update(all => [...all, small]);
      } catch (err) {
        console.error('A picture could not be read', err);
        this.messages.done('product.picture_unreadable', { name: file.name });
      }
    }
    this.readingPictures.set(false);
  }

  protected dropNewPicture(index: number) {
    this.added.update(all => all.filter((_, i) => i !== index));
  }

  protected dropOldPicture(id: number) {
    this.removed.update(all => [...all, id]);
  }

  protected async save() {
    if (this.saving() || this.readingPictures()) return;
    this.tried.set(true);
    this.form.markAllAsTouched();
    const form = this.form.getRawValue();
    if (this.price() < 0) this.form.controls.discount.setErrors({ tooMuch: true });
    if (this.form.invalid || this.pictureCount() === 0) {
      this.messages.done('form.incomplete');
      return;
    }

    this.saving.set(true);
    try {
      await (this.product() ? this.change(this.product()!) : this.add());
      this.saved = true;
      const before = this.product();
      const newPrice = !!before && before.mrp !== form.mrp;
      this.messages.done(newPrice ? 'product.saved_price_waits' : 'product.saved', {
        name: form.name,
      });
      await this.router.navigateByUrl('/products');
    } catch {
      // The interceptor has shown and logged the error. What was typed stays on the page.
    } finally {
      this.saving.set(false);
    }
  }

  private async add() {
    const form = this.form.getRawValue();
    const parent = this.parent('Simple', null);
    if (this.newParentId) await this.api.changeParent(this.newParentId, parent);
    else this.newParentId = await this.api.addParent(parent);
    await this.api.add(
      toFields(form, this.newParentId),
      form.categories.map(pickOf),
      this.picturesToSend()
    );
  }

  private async change(product: Product) {
    const form = this.form.getRawValue();
    await this.api.change(
      product.id,
      toFields(form, product.productParentId, product),
      form.categories.map(pickOf)
    );
    await this.api.changeParent(
      product.productParentId,
      this.parent(product.productType, product.productParentName)
    );
    if (this.added().length) {
      await this.api.addPictures(product.id, this.picturesToSend());
      this.added.set([]);
    }
    for (const id of this.removed()) {
      if (this.deleted.has(id)) continue;
      await this.api.deletePicture(id);
      this.deleted.add(id);
    }
  }

  private parent(productType: string, name: string | null) {
    const { brandId, origin, details } = this.form.getRawValue();
    return {
      name,
      brandId: brandId!,
      originId: origin.trim(),
      productType,
      description: detailsToSend(details, this.product()),
    };
  }

  private picturesToSend() {
    const altImageName = this.form.getRawValue().name.trim();
    return this.added().map(base64Attch => ({ base64Attch, altImageName }));
  }
}

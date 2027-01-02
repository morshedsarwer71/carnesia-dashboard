import { HttpErrorResponse } from '@angular/common/http';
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
import { Approvals } from '@shared/approvals';
import { HasChanges } from '@shared/ask-before-leaving';
import { SCAN_BY, StockLabelsApi } from '@shared/labels';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { shrinkPicture } from '@shared/shrink-picture';
import { TakaPipe } from '@shared/taka.pipe';
import { CatalogueApi } from '../catalogue.api';
import { KindFields } from '../kinds/kind-fields';
import { Values, wrongFields } from '../kinds/kind.models';
import { ProductsApi } from '../products.api';
import { Product, ProductListItem } from '../products.models';
import { VariantEditor } from './variant-editor';
import { VariantList } from './variant-list';
import { VariantDraft, commonStart, variantKey } from './variants';
import {
  EMPTY_FORM,
  categoryOptions,
  detailsFit,
  detailsToSend,
  hasFormatting,
  neededInParts,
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

interface NewPicture {
  data: string;
  /** 0 for all colours. */
  colorId: number;
}

/** Adds a product, with or without variants, or changes one. */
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
    KindFields,
    VariantEditor,
    VariantList,
  ],
  templateUrl: './product-form.html',
  styleUrl: './product-form.scss',
  host: { '(window:beforeunload)': 'warnBeforeClosing($event)' },
})
export class ProductForm implements HasChanges {
  protected readonly automatic = inject(Approvals).automatic;
  private readonly api = inject(ProductsApi);
  private readonly catalogue = inject(CatalogueApi);
  private readonly labels = inject(StockLabelsApi);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly build = inject(NonNullableFormBuilder);

  /** From the address. Missing for a new product. */
  readonly id = input<string>();
  /** From the address: the product that gets more colours or sizes. */
  readonly like = input<string>();

  protected readonly countries = COUNTRIES;
  protected readonly labelKinds = SCAN_BY;
  protected readonly units = ['pcs', 'mg', 'g', 'kg', 'ml', 'l'];

  protected readonly data = resource({
    params: () => ({ id: this.id() ?? this.like() }),
    loader: async ({ params: { id } }) => {
      const [brands, tree, product, scanBy, kinds] = await Promise.all([
        this.api.brands(),
        this.api.categories(),
        id ? this.api.get(Number(id)) : undefined,
        id ? undefined : this.labels.ofNewProducts(),
        this.catalogue.kinds(),
      ]);
      if (product === null) throw new Error(this.translate.instant('product.not_found'));
      const variants = product ? await this.api.variants(product.productParentId) : [];
      return { brands, categories: categoryOptions(tree), product, variants, scanBy, kinds };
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
  private readonly found = computed(() => (this.data.hasValue() ? this.data.value() : undefined));
  /** The product that is being changed. */
  protected readonly product = computed<Product | undefined>(() =>
    this.id() ? this.found()?.product : undefined
  );
  /** The product that gets more variants. */
  private readonly source = computed(() => (this.id() ? undefined : this.found()?.product));
  protected readonly likeName = computed(() => {
    const source = this.source();
    return source && (source.productParentName || source.productName);
  });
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
    colorName: [EMPTY_FORM.colorName],
    colorCode: [EMPTY_FORM.colorCode],
    weight: [EMPTY_FORM.weight, [Validators.required, Validators.min(0)]],
    uom: [EMPTY_FORM.uom, Validators.required],
    dimension: [EMPTY_FORM.dimension],
    shelfLife: [EMPTY_FORM.shelfLife, [Validators.min(0), Validators.pattern(/^\d*$/)]],
    points: [EMPTY_FORM.points, [Validators.min(0), Validators.pattern(/^\d*$/)]],
    isNewArrival: [EMPTY_FORM.isNewArrival],
    scanBy: [EMPTY_FORM.scanBy],
    inParts: [EMPTY_FORM.inParts],
    looseUnit: [EMPTY_FORM.looseUnit, neededInParts],
    looseSize: [EMPTY_FORM.looseSize, neededInParts],
    loosePrice: [EMPTY_FORM.loosePrice, neededInParts],
    looseFractions: [EMPTY_FORM.looseFractions],
    warrantyMonths: [
      EMPTY_FORM.warrantyMonths,
      [Validators.min(0), Validators.max(600), Validators.pattern(/^\d*$/)],
    ],
    asksSerial: [EMPTY_FORM.asksSerial],
    description: [EMPTY_FORM.description],
    details: [EMPTY_FORM.details, detailsFit],
    metaTitle: [EMPTY_FORM.metaTitle],
    metaTags: [EMPTY_FORM.metaTags],
    searchTags: [EMPTY_FORM.searchTags],
    metaDescription: [EMPTY_FORM.metaDescription],
  });
  private readonly value = toSignal(this.form.valueChanges);
  /** A new product starts with what the merchant chose, until somebody changes it here. */
  private readonly startsWith = effect(() => {
    const scanBy = this.found()?.scanBy;
    const field = this.form.controls.scanBy;
    if (scanBy !== undefined && !field.dirty) field.setValue(scanBy);
  });
  /** The stock whose labels can no longer be scanned once this is saved. */
  protected readonly oldLabels = computed(() => {
    this.value();
    const product = this.product();
    if (!product || this.form.controls.scanBy.value === product.scanBy) return 0;
    return this.found()!.variants.find(x => x.productId === product.id)?.stock ?? 0;
  });
  protected readonly price = computed(() => {
    this.value();
    return salesPrice(this.form.getRawValue());
  });

  /** True while a product with several colours or sizes is being added. */
  protected readonly several = signal(false);
  protected readonly draft = new VariantDraft(
    computed(() => {
      this.value();
      return this.form.controls.sku.value;
    }),
    computed(() => {
      this.value();
      return this.form.controls.mrp.value;
    }),
    computed(() => (this.found()?.variants ?? []).map(x => variantKey(x.colorName, x.size))),
    mrp => {
      this.value();
      return salesPrice({ ...this.form.getRawValue(), mrp }) >= 0;
    }
  );

  /** The kind and its fields belong to all variants together, like the brand. */
  protected readonly kindId = signal<number | null>(null);
  protected readonly details = signal<Values>({});
  protected readonly detailsChanged = signal(false);
  protected readonly kindFields = computed(
    () => this.found()?.kinds.find(x => x.id === this.kindId())?.fields ?? []
  );

  /** New pictures in base64, sent when the form is saved. */
  protected readonly added = signal<NewPicture[]>([]);
  private readonly removed = signal<number[]>([]);
  private readonly deleted = new Set<number>();
  protected readonly kept = computed(() =>
    (this.product()?.images ?? []).filter(x => !this.removed().includes(x.id))
  );
  private readonly pictureCount = computed(() => this.kept().length + this.added().length);

  protected readonly tried = signal(false);
  private readonly needsPicture = computed(() =>
    this.several() ? this.draft.withoutPicture(this.added()) : this.pictureCount() === 0
  );
  protected readonly pictureMissing = computed(() => this.tried() && this.needsPicture());
  protected readonly saving = signal(false);
  protected readonly readingPictures = signal(false);
  private saved = false;
  /** Kept when the second step fails, so that trying again does not add it twice. */
  private newParentId?: number;

  constructor() {
    effect(() => {
      const product = this.product();
      if (!product) return;
      this.form.reset(toForm(product));
      this.kindId.set(product.kindId);
      this.details.set(product.details ?? {});
      this.detailsChanged.set(false);
      this.added.set([]);
      this.removed.set([]);
      this.tried.set(false);
    });
    effect(() => {
      const source = this.source();
      if (!source) return;
      const skus = untracked(() => this.found()!.variants.map(x => x.sku));
      this.form.reset({
        ...toForm(source),
        name: untracked(() => this.likeName()!),
        sku: commonStart(skus),
      });
      // These belong to the parent, so they are changed on the page of a variant.
      for (const key of ['brandId', 'origin', 'details'] as const)
        this.form.controls[key].disable();
      this.several.set(true);
    });
  }

  hasChanges() {
    return (
      !this.saved &&
      (this.form.dirty ||
        this.detailsChanged() ||
        this.added().length + this.removed().length > 0 ||
        (this.several() && this.draft.changed()))
    );
  }

  protected warnBeforeClosing(event: BeforeUnloadEvent) {
    if (this.hasChanges()) event.preventDefault();
  }

  protected checkParts() {
    for (const key of ['looseUnit', 'looseSize', 'loosePrice'] as const)
      this.form.controls[key].updateValueAndValidity();
  }

  protected setKind(id: number | null) {
    this.kindId.set(id);
    this.detailsChanged.set(true);
  }

  protected setDetails(values: Values) {
    this.details.set(values);
    this.detailsChanged.set(true);
  }

  protected async addPictures(box: HTMLInputElement) {
    const files = [...(box.files ?? [])];
    box.value = '';
    this.readingPictures.set(true);
    for (const file of files) {
      try {
        const small = await shrinkPicture(file);
        this.added.update(all => [...all, { data: small, colorId: 0 }]);
      } catch (err) {
        console.error('A picture could not be read', err);
        this.messages.done('product.picture_unreadable', { name: file.name });
      }
    }
    this.readingPictures.set(false);
  }

  protected setPictureColor(index: number, colorId: number) {
    this.added.update(all => all.map((x, i) => (i === index ? { ...x, colorId } : x)));
  }

  protected dropNewPicture(index: number) {
    this.added.update(all => all.filter((_, i) => i !== index));
  }

  protected dropOldPicture(id: number) {
    this.removed.update(all => [...all, id]);
  }

  protected markShown(ids: number[]) {
    const now = (x: ProductListItem) => (ids.includes(x.productId) ? { ...x, isPublish: true } : x);
    this.data.update(data => data && { ...data, variants: data.variants.map(now) });
  }

  protected async save() {
    if (this.saving() || this.readingPictures()) return;
    this.tried.set(true);
    this.form.markAllAsTouched();
    const form = this.form.getRawValue();
    if (this.price() < 0) this.form.controls.discount.setErrors({ tooMuch: true });
    if (
      this.form.invalid ||
      this.needsPicture() ||
      wrongFields(this.kindFields(), this.details()).length > 0 ||
      (this.several() && !this.draft.complete())
    ) {
      this.messages.done('form.incomplete');
      return;
    }

    this.saving.set(true);
    try {
      if (this.several()) {
        await this.addSeveral();
        return;
      }
      await (this.product() ? this.change(this.product()!) : this.add());
      this.saved = true;
      const before = this.product();
      const waits = !!before && before.mrp !== form.mrp && !this.automatic().prices;
      this.messages.done(waits ? 'product.saved_price_waits' : 'product.saved', {
        name: form.name,
      });
      await this.router.navigateByUrl('/products');
    } catch {
      // The interceptor has shown and logged the error. What was typed stays on the page.
    } finally {
      this.saving.set(false);
    }
  }

  /** Opens the first new variant afterwards, where all can be put on the website at once. */
  private async addSeveral() {
    const form = this.form.getRawValue();
    const source = this.source();
    const variants = this.draft.toSend(this.added());
    const parentId = await this.api.addWithVariants(
      toFields(form, 0),
      {
        name: form.name.trim(),
        parentId: source?.productParentId ?? null,
        parent: this.parent('Compound', form.name.trim()),
      },
      form.categories.map(pickOf),
      this.picturesToSend(),
      variants,
      form.scanBy
    );
    this.saved = true;
    this.messages.done('variant.added', { name: form.name, count: variants.length });
    const all = await this.api.variants(parentId);
    const first = all.find(x => x.sku === variants[0].sku);
    await this.router.navigateByUrl(first ? `/products/${first.productId}` : '/products');
  }

  private async add() {
    const form = this.form.getRawValue();
    const parent = this.parent('Simple', null);
    if (this.newParentId) await this.api.changeParent(this.newParentId, parent);
    else this.newParentId = await this.api.addParent(parent);
    await this.api.add(
      toFields(form, this.newParentId),
      form.categories.map(pickOf),
      this.picturesToSend(),
      form.scanBy
    );
  }

  private async change(product: Product) {
    const form = this.form.getRawValue();
    await this.api.change(
      product.id,
      toFields(form, product.productParentId, product),
      form.categories.map(pickOf),
      form.scanBy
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
      kindDetails: { kindId: this.kindId(), values: this.details() },
    };
  }

  private picturesToSend() {
    const altImageName = this.form.getRawValue().name.trim();
    return this.added().map(({ data }) => ({ base64Attch: data, altImageName }));
  }
}

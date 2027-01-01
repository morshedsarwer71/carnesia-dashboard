import { Component, inject, input, resource } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ProductsApi } from '../products/products.api';

/** Brand, main category and product, kept in the address. */
@Component({
  selector: 'app-report-filters',
  imports: [MatFormFieldModule, MatInputModule, MatSelectModule, TranslatePipe],
  template: `
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>{{ 'product.brand' | translate }}</mat-label>
      <mat-select
        canSelectNullableOptions
        [value]="brandId() || null"
        (valueChange)="show({ brandId: $event })"
      >
        <mat-option [value]="null">{{ 'report.all' | translate }}</mat-option>
        @for (brand of brands.value(); track brand.brandId) {
          <mat-option [value]="brand.brandId + ''">{{ brand.name }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>{{ 'product.category' | translate }}</mat-label>
      <mat-select
        canSelectNullableOptions
        [value]="categoryId() || null"
        (valueChange)="show({ categoryId: $event })"
      >
        <mat-option [value]="null">{{ 'report.all' | translate }}</mat-option>
        @for (category of categories.value(); track category.id) {
          <mat-option [value]="category.id + ''">{{ category.parentCat }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>{{ 'product.product' | translate }}</mat-label>
      <input
        #box
        matInput
        type="search"
        [placeholder]="'product.search' | translate"
        [value]="text()"
        (change)="show({ text: box.value.trim() || null })"
      />
    </mat-form-field>
  `,
  styles: `
    :host {
      display: contents;
    }
  `,
})
export class ReportFilters {
  private readonly products = inject(ProductsApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly brandId = input('');
  readonly categoryId = input('');
  readonly text = input('');

  // Without them the report still works.
  protected readonly brands = resource({
    defaultValue: [],
    loader: () => this.products.brands().catch(() => []),
  });
  protected readonly categories = resource({
    defaultValue: [],
    loader: () => this.products.categories().catch(() => []),
  });

  protected show = (queryParams: Record<string, string | null>) =>
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
}

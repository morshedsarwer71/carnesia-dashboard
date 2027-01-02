import { HttpClient, HttpContext } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { firstValueFrom } from 'rxjs';
import { ProductField, ProductKind } from './kinds/kind.models';

const API = '/api/v1/admin';
const ownError = () => new HttpContext().set(SHOWS_OWN_ERROR, true);

export interface Category {
  id: number;
  name: string;
  imageUrl: string | null;
  /** With those in the categories below it. */
  products: number;
  children: Category[];
}

export interface BrandLine {
  id: number;
  name: string;
  description: string;
  isPublished: boolean;
  isTop: boolean;
  imageUrl: string | null;
  logoUrl: string | null;
  products: number;
}

export interface WaitingPrice {
  productPriceId: number;
  productId: number;
  productName: string;
  productsku: string;
  mrp: number;
  newMRP: number;
  discount: number | null;
  isPercent: boolean;
}

export interface ImportResult {
  products: number;
  variants: number;
  saved: boolean;
  problems: { line: number; text: string }[];
}

@Service()
export class CatalogueApi {
  private readonly http = inject(HttpClient);

  private get = <T>(path: string) =>
    firstValueFrom(this.http.get<T>(`${API}/${path}`, { context: ownError() }));
  private post = <T>(path: string, body: unknown) =>
    firstValueFrom(this.http.post<T>(`${API}/${path}`, body));

  categories = () => this.get<Category[]>('categories/overview');
  addCategory = (category: { name: string; parentId: number | null; picture: string | null }) =>
    this.post<number>('categories/new', category);
  changeCategory = (id: number, category: { name: string; picture: string | null }) =>
    firstValueFrom(this.http.put(`${API}/categories/${id}/name`, category));
  removeCategory = (id: number) =>
    firstValueFrom(this.http.delete(`${API}/categories/${id}/empty`));

  brands = () => this.get<BrandLine[]>('brands/overview');
  addBrand = (brand: object) => this.post<number>('brands/new', brand);
  changeBrand = (id: number, brand: object) =>
    firstValueFrom(this.http.put(`${API}/brands/${id}/details`, brand));
  removeBrand = (id: number) => firstValueFrom(this.http.delete(`${API}/brands/${id}/empty`));

  kinds = () => this.get<ProductKind[]>('product-kinds');
  saveKind = (id: number | null, kind: { name: string; fields: ProductField[] }) =>
    id === null
      ? this.post<number>('product-kinds', kind)
      : firstValueFrom(this.http.put<number>(`${API}/product-kinds/${id}`, kind));
  removeKind = (id: number) => firstValueFrom(this.http.delete(`${API}/product-kinds/${id}`));

  waitingPrices = () => this.get<WaitingPrice[]>('product-prices/waiting');
  approvePrice = (id: number) => this.post(`product-prices/${id}/approve`, null);
  refusePrice = (id: number) => this.post(`product-prices/${id}/refuse`, null);

  import = (rows: object[], checkOnly: boolean) =>
    this.post<ImportResult>('products/import', { rows, checkOnly });
}

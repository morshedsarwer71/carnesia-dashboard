import { HttpClient, HttpContext, HttpErrorResponse, httpResource } from '@angular/common/http';
import { Service, Signal, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { catchError, firstValueFrom, of, throwError } from 'rxjs';
import {
  Brand,
  CategoryBranch,
  CategoryPick,
  Picture,
  Product,
  ProductFields,
  ProductListItem,
  ProductParent,
} from './products.models';

const API = '/api/v1/admin';

export interface ProductQuery {
  text: string;
  brandId: number | null;
  published: boolean | null;
  page: number;
  pageSize: number;
}

@Service()
export class ProductsApi {
  private readonly http = inject(HttpClient);

  /** Call it where a component is created. It loads again whenever the query changes. */
  listResource(query: Signal<ProductQuery>) {
    return httpResource<ProductListItem[]>(() => {
      const { text, brandId, published, page, pageSize } = query();
      return {
        url: `${API}/products/list`,
        params: {
          page,
          pageSize,
          ...(text && { text }),
          ...(brandId !== null && { brandId }),
          ...(published !== null && { published }),
        },
        context: new HttpContext().set(SHOWS_OWN_ERROR, true),
      };
    });
  }

  brands = () => firstValueFrom(this.http.get<Brand[]>(`${API}/brands`));

  categories = () => firstValueFrom(this.http.get<CategoryBranch[]>(`${API}/categories/tree`));

  /** Null when there is no such product. */
  get = (id: number) => firstValueFrom(this.http.get<Product | null>(`${API}/products/${id}`));

  togglePublished = (id: number) => this.post(`products/${id}/toggle-published`, null);

  delete = (id: number) =>
    firstValueFrom(this.http.delete(`${API}/products/${id}`, { responseType: 'text' }));

  addParent = (parent: ProductParent) =>
    firstValueFrom(this.http.post<number>(`${API}/product-parents`, parent));

  changeParent = (id: number, parent: ProductParent) => this.put(`product-parents/${id}`, parent);

  add = (product: ProductFields, categories: CategoryPick[], images: Picture[]) =>
    this.post('products', {
      productDTO: product,
      freeProducts: [],
      prodCategories: categories,
      images,
    });

  /** Null leaves the free products as they are. */
  change = (id: number, product: ProductFields, categories: CategoryPick[]) =>
    this.put(`products/${id}`, {
      updateProductDTO: product,
      updateFreeProducts: null,
      updateProdCategories: categories,
    });

  addPictures = (id: number, images: Picture[]) => this.post(`products/${id}/images`, { images });

  /** The API answers 400 when the picture is off the product but its file was already gone. */
  deletePicture = (id: number) =>
    firstValueFrom(
      this.http
        .delete(`${API}/product-images/${id}`, { responseType: 'text' })
        .pipe(
          catchError((err: HttpErrorResponse) =>
            err.status === 400 ? of('') : throwError(() => err)
          )
        )
    );

  private post = (path: string, body: unknown) =>
    firstValueFrom(this.http.post(`${API}/${path}`, body, { responseType: 'text' }));

  private put = (path: string, body: unknown) =>
    firstValueFrom(this.http.put(`${API}/${path}`, body, { responseType: 'text' }));
}

import { HttpClient, HttpContext, HttpErrorResponse, httpResource } from '@angular/common/http';
import { Service, Signal, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { ScanBy } from '@shared/labels';
import { catchError, firstValueFrom, of, throwError } from 'rxjs';
import {
  Brand,
  CategoryBranch,
  CategoryPick,
  NewVariant,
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

  /** All products with this parent, the oldest first. */
  variants = async (parentId: number) => {
    const params = { parentId, page: 1, pageSize: 100 };
    const found = await firstValueFrom(
      this.http.get<ProductListItem[]>(`${API}/products/list`, { params })
    );
    return found.reverse();
  };

  /** Gives the id of the parent. With `parentId` the variants join a product that is there. */
  addWithVariants = (
    product: ProductFields,
    about: { name: string; parentId: number | null; parent: ProductParent },
    prodCategories: CategoryPick[],
    images: Picture[],
    variants: NewVariant[],
    scanBy: ScanBy
  ) =>
    firstValueFrom(
      this.http.post<number>(`${API}/products/with-variants`, {
        ...product,
        name: about.name,
        parentId: about.parentId,
        brandId: about.parent.brandId,
        originId: about.parent.originId,
        richDescription: about.parent.description,
        kindDetails: about.parent.kindDetails,
        prodCategories,
        images,
        variants,
        scanBy,
      })
    );

  publish = (products: ProductListItem[]) =>
    this.post(
      'products/publish/bulk',
      products.map(x => ({ productSku: x.sku, productCode: x.productCode, isPublish: 1 }))
    );

  togglePublished = (id: number) => this.post(`products/${id}/toggle-published`, null);

  delete = (id: number) =>
    firstValueFrom(this.http.delete(`${API}/products/${id}`, { responseType: 'text' }));

  addParent = (parent: ProductParent) =>
    firstValueFrom(this.http.post<number>(`${API}/product-parents`, parent));

  changeParent = (id: number, parent: ProductParent) => this.put(`product-parents/${id}`, parent);

  add = (
    { till, ...product }: ProductFields,
    categories: CategoryPick[],
    images: Picture[],
    scanBy: ScanBy
  ) =>
    this.post('products', {
      productDTO: product,
      till,
      freeProducts: [],
      prodCategories: categories,
      images,
      scanBy,
    });

  /** Null leaves the free products as they are. */
  change = (
    id: number,
    { till, ...product }: ProductFields,
    categories: CategoryPick[],
    scanBy: ScanBy
  ) =>
    this.put(`products/${id}`, {
      updateProductDTO: product,
      till,
      updateFreeProducts: null,
      updateProdCategories: categories,
      scanBy,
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

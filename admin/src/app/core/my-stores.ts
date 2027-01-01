import { HttpClient, HttpContext, httpResource } from '@angular/common/http';
import { Service, computed, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SHOWS_OWN_ERROR } from './api.interceptors';
import { AuthService } from './auth.service';
import { writeJson } from './storage';

interface MyStores {
  current: number | null;
  stores: { id: number; name: string }[];
}

const URL = '/api/v1/admin/my-stores';
const KEY = 'admin-store';

/** The stores that the user may work in. The API keeps the present one with the login. */
@Service()
export class MyStoresService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  private readonly data = httpResource<MyStores>(() =>
    this.auth.user()
      ? { url: URL, context: new HttpContext().set(SHOWS_OWN_ERROR, true) }
      : undefined
  );
  readonly all = computed(() => (this.data.hasValue() ? this.data.value().stores : []));
  readonly current = computed(() => {
    const id = this.data.hasValue() ? this.data.value().current : null;
    return this.all().find(x => x.id === id);
  });

  constructor() {
    // Another tab went to another store, so what this one shows is no longer about the present one.
    window.addEventListener('storage', event => {
      if (event.key === KEY && event.newValue) location.reload();
    });
  }

  /** Every page shows shelves, stock or bills of one store, so all of it is read again. */
  async switchTo(storeId: number) {
    await firstValueFrom(this.http.put(`${URL}/current`, { storeId }));
    writeJson(KEY, { storeId, at: Date.now() });
    // For someone who stays on a page with unsaved changes when the browser asks.
    this.data.reload();
    location.reload();
  }
}

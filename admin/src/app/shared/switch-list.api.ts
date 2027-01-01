import { HttpClient, HttpContext } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { MessageService } from '@core/message.service';
import { firstValueFrom } from 'rxjs';
import { Confirm } from './confirm';

const API = '/api/v1/admin';

/** Lists of things that are switched on and off, such as coupons and banners. The calls are the same for all, each under its own path. */
@Service()
export class SwitchListApi {
  private readonly http = inject(HttpClient);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);

  get = <T>(path: string, params: Record<string, string> = {}) =>
    firstValueFrom(
      this.http.get<T>(`${API}/${path}`, {
        params,
        context: new HttpContext().set(SHOWS_OWN_ERROR, true),
      })
    );

  /** Changes the one at the path when `isNew` is false, and adds one otherwise. */
  save = (path: string, isNew: boolean, body: object) =>
    firstValueFrom(
      isNew ? this.http.post(`${API}/${path}`, body) : this.http.put(`${API}/${path}`, body)
    );

  /** True when it worked. The interceptor shows why it did not. */
  async switch(path: string, isOn: boolean): Promise<boolean> {
    try {
      await firstValueFrom(this.http.put(`${API}/${path}/switch`, { isOn }));
      return true;
    } catch {
      return false;
    }
  }

  async remove(path: string, name: string): Promise<boolean> {
    const ask = { text: 'promo.ask_delete', params: { name }, yes: 'delete' };
    if (!(await firstValueFrom(this.confirm.ask(ask)))) return false;
    try {
      await firstValueFrom(this.http.delete(`${API}/${path}`));
      this.messages.done('promo.deleted');
      return true;
    } catch {
      return false;
    }
  }
}

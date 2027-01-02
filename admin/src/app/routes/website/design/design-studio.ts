import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { APP_CONFIG } from '@core/config';
import { MessageService } from '@core/message.service';
import { firstValueFrom } from 'rxjs';
import { PageLine } from '../pages';
import { Design, FIXED_PAGES, SiteLook, addressOfPage, missingIn, withoutEmpty } from './look';

const API = '/api/v1/admin/website';

/** The design that is open. One for each time the page is opened. */
@Injectable()
export class DesignStudio {
  private readonly http = inject(HttpClient);
  private readonly messages = inject(MessageService);
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;

  /** As the API has it. */
  readonly design = signal<Design | null>(null);
  /** As it is on the screen. */
  readonly look = signal<SiteLook | null>(null);
  readonly problem = signal('');
  readonly busy = signal(false);
  readonly isChanged = computed(() => !!this.look() && this.look() !== this.design()?.look);
  /** Pages of the website that a link can lead to. */
  readonly addresses = signal<string[]>(FIXED_PAGES);

  async load() {
    this.problem.set('');
    try {
      const context = new HttpContext().set(SHOWS_OWN_ERROR, true);
      const [design, pages] = await Promise.all([
        firstValueFrom(this.http.get<Design>(`${API}/design`, { context })),
        firstValueFrom(this.http.get<PageLine[]>(`${API}/pages`, { context })),
      ]);
      this.addresses.set([...pages.filter(x => x.isShown).map(addressOfPage), ...FIXED_PAGES]);
      this.take(design);
    } catch (err) {
      this.problem.set(this.messages.textOf(err));
    }
  }

  change(part: Partial<SiteLook>) {
    this.look.update(x => ({ ...x!, ...part }));
  }

  /** Saves what is on the screen as the draft. False when it could not. */
  async save(): Promise<boolean> {
    const look = this.look()!;
    const missing = missingIn(look);
    if (missing) {
      this.messages.done(missing);
      return false;
    }
    return this.ask(() => this.http.put<Design>(`${API}/design`, withoutEmpty(look)));
  }

  async publish(): Promise<boolean> {
    if (this.isChanged() && !(await this.save())) return false;
    return this.ask(() => this.http.post<Design>(`${API}/design/publish`, null));
  }

  dropDraft = () => this.ask(() => this.http.delete<Design>(`${API}/design/draft`));

  /** Puts the design that a website begins with on the screen. Nothing is saved yet. */
  async startAgain() {
    try {
      this.look.set(await firstValueFrom(this.http.get<SiteLook>(`${API}/design/start`)));
    } catch {
      // The interceptor has shown and logged the error.
    }
  }

  /** Returns where the picture is kept, or null. */
  async upload(picture: string): Promise<string | null> {
    try {
      return await firstValueFrom(this.http.post<string>(`${API}/design/pictures`, { picture }));
    } catch {
      return null;
    }
  }

  /** The address of a picture for this panel. Those in /brand come with the website and not with the API. */
  pictureOf = (path: string | null): string | null => {
    if (!path) return null;
    if (/^https?:/i.test(path)) return path;
    if (!path.startsWith('/brand/')) return `${this.apiUrl}/${path}`;
    const address = this.design()?.address;
    return address ? address + path : null;
  };

  private async ask(call: () => ReturnType<typeof this.http.get<Design>>) {
    if (this.busy()) return false;
    this.busy.set(true);
    try {
      this.take(await firstValueFrom(call()));
      return true;
    } catch {
      // The interceptor has shown and logged the error. What was changed stays on the screen.
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  private take(design: Design) {
    this.design.set(design);
    this.look.set(design.look);
  }
}

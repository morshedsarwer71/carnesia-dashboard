import { Component, computed, effect, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { SwitchListApi } from '@shared/switch-list.api';
import { addressOfPage } from './design/look';
import { RichText } from './rich-text';

const PATH = 'website/pages';
const MOST = 100_000;

interface Page {
  slug: string;
  title: string;
  description: string | null;
  text: string;
  isPolicy: boolean;
  isShown: boolean;
  position: number;
}

const NEW: Page = {
  slug: '',
  title: '',
  description: '',
  text: '',
  isPolicy: false,
  isShown: true,
  position: 100,
};

/** "Size guide" becomes "size-guide". */
const slugOf = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

@Component({
  selector: 'app-page-form',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSlideToggleModule,
    RouterLink,
    TranslatePipe,
    LoadProblem,
    RichText,
  ],
  template: `
    <div class="toolbar">
      <a matButton routerLink="/website/pages">
        <mat-icon svgIcon="arrow_back" />
        {{ 'page.all' | translate }}
      </a>
    </div>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="loaded.reload()" />
    } @else if (loaded.isLoading()) {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    } @else {
      <form class="card" (submit)="$event.preventDefault(); save()">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'site.post_title' | translate }}</mat-label>
          <input
            #title
            matInput
            maxlength="200"
            [value]="page().title"
            (input)="change({ title: title.value })"
          />
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'page.address' | translate }}</mat-label>
          <input
            #slug
            matInput
            maxlength="80"
            autocapitalize="none"
            [value]="page().slug"
            (change)="own = true; change({ slug: slugOf(slug.value) })"
          />
          <mat-hint>{{ address() }}</mat-hint>
        </mat-form-field>
        <app-rich-text label="site.text" [value]="first()" (changed)="change({ text: $event })" />
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'page.description' | translate }}</mat-label>
          <input
            #about
            matInput
            maxlength="300"
            [value]="page().description ?? ''"
            (input)="change({ description: about.value })"
          />
        </mat-form-field>
        <mat-slide-toggle
          [checked]="page().isPolicy"
          (change)="change({ isPolicy: $event.checked })"
        >
          {{ 'page.is_policy' | translate }}
        </mat-slide-toggle>
        <mat-slide-toggle [checked]="page().isShown" (change)="change({ isShown: $event.checked })">
          {{ 'product.' + (page().isShown ? 'shown' : 'hidden') | translate }}
        </mat-slide-toggle>
        @if (wrong()) {
          <p class="wrong" role="alert">{{ wrong() | translate }}</p>
        }
        <div class="toolbar">
          <span class="fill"></span>
          <button matButton="filled" type="submit" [disabled]="saving()">
            {{ (saving() ? 'form.saving' : 'form.save') | translate }}
          </button>
        </div>
      </form>
    }
  `,
  styles: `
    form {
      max-width: 900px;
    }

    .wrong {
      margin: 0;
      color: var(--c3);
    }
  `,
})
export class PageForm {
  private readonly api = inject(SwitchListApi);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);

  /** The name in the address, or `new`. */
  readonly slug = input.required<string>();
  protected readonly loaded = resource({
    params: () => (this.slug() === 'new' ? undefined : this.slug()),
    loader: ({ params }) => this.api.get<Page>(`${PATH}/${params}`),
  });
  protected readonly problem = problemOfResource(this.loaded);
  protected readonly page = signal(NEW);
  /** What the editor begins with. */
  protected readonly first = signal('');
  protected readonly address = computed(() => addressOfPage(this.page()));
  protected readonly wrong = signal('');
  protected readonly saving = signal(false);
  protected readonly slugOf = slugOf;
  /** The address was typed and follows the title no longer. */
  protected own = false;
  private changed = false;

  constructor() {
    effect(() => {
      if (!this.loaded.hasValue()) return;
      const page = this.loaded.value();
      this.page.set(page);
      this.first.set(page.text);
      this.own = true;
    });
  }

  hasChanges = () => this.changed;

  protected change(part: Partial<Page>) {
    this.changed = true;
    const slug = part.title !== undefined && !this.own ? { slug: slugOf(part.title) } : {};
    this.page.update(x => ({ ...x, ...part, ...slug }));
  }

  protected async save() {
    const page = this.page();
    this.wrong.set(
      !page.title.trim() || !page.text || !page.slug
        ? 'form.incomplete'
        : page.slug === 'new'
          ? 'page.other_address'
          : page.text.length > MOST
            ? 'site.too_long'
            : ''
    );
    if (this.wrong() || this.saving()) return;
    const isNew = this.slug() === 'new';
    this.saving.set(true);
    try {
      await this.api.save(isNew ? PATH : `${PATH}/${this.slug()}`, isNew, page);
      this.changed = false;
      this.messages.done('promo.saved');
      await this.router.navigateByUrl('/website/pages');
    } catch {
      // The interceptor has shown and logged the error. What was typed stays.
    } finally {
      this.saving.set(false);
    }
  }
}

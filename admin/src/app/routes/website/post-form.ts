import { Component, effect, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { PictureInput } from '@shared/picture-input';
import { SwitchListApi } from '@shared/switch-list.api';
import { Post } from './blog';
import { RichText } from './rich-text';

const PATH = 'website/blog';
const MOST = 50_000;

@Component({
  selector: 'app-post-form',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    RouterLink,
    TranslatePipe,
    LoadProblem,
    PictureInput,
    RichText,
  ],
  template: `
    <div class="toolbar">
      <a matButton routerLink="/website/blog">
        <mat-icon svgIcon="arrow_back" />
        {{ 'site.blog' | translate }}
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
            #box
            matInput
            maxlength="300"
            [value]="title()"
            (input)="title.set(box.value); changed = true"
          />
        </mat-form-field>
        <app-picture-input
          label="promo.picture"
          shape="banner"
          [path]="loaded.value()?.post?.imageUrl ?? null"
          (chosen)="picture.set($event); changed = true"
        />
        <app-rich-text
          label="site.post_text"
          [value]="loaded.value()?.text ?? ''"
          (changed)="text.set($event); changed = true"
        />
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
export class PostForm {
  private readonly api = inject(SwitchListApi);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);

  /** The id of a post, or `new`. */
  readonly id = input.required<string>();
  protected readonly loaded = resource({
    params: () => (this.id() === 'new' ? undefined : this.id()),
    loader: ({ params }) => this.api.get<{ post: Post; text: string }>(`${PATH}/${params}`),
  });
  protected readonly problem = problemOfResource(this.loaded);
  protected readonly title = signal('');
  protected readonly text = signal('');
  protected readonly picture = signal<string | null>(null);
  protected readonly wrong = signal('');
  protected readonly saving = signal(false);
  protected changed = false;

  constructor() {
    effect(() => {
      if (!this.loaded.hasValue()) return;
      const { post, text } = this.loaded.value();
      this.title.set(post.title);
      this.text.set(text);
    });
  }

  hasChanges = () => this.changed;

  protected async save() {
    const old = this.loaded.hasValue() ? this.loaded.value().post : null;
    this.wrong.set(
      !this.title().trim() || !this.text()
        ? 'form.incomplete'
        : !(this.picture() || old?.imageUrl)
          ? 'site.needs_picture'
          : this.text().length > MOST
            ? 'site.too_long'
            : ''
    );
    if (this.wrong() || this.saving()) return;
    this.saving.set(true);
    try {
      await this.api.save(old ? `${PATH}/${old.id}` : PATH, !old, {
        title: this.title(),
        text: this.text(),
        picture: this.picture(),
      });
      this.changed = false;
      this.messages.done(old?.isShown ? 'promo.saved' : 'site.saved_hidden');
      await this.router.navigateByUrl('/website/blog');
    } catch {
      // The interceptor has shown and logged the error. What was typed stays.
    } finally {
      this.saving.set(false);
    }
  }
}

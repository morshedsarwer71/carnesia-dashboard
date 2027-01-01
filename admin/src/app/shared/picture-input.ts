import { Component, computed, inject, input, output, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { PictureUrlPipe } from './picture-url.pipe';
import { PictureShape, shrinkPicture } from './shrink-picture';

/** Shows a picture and takes another one for it. */
@Component({
  selector: 'app-picture-input',
  imports: [MatIconModule, TranslatePipe, PictureUrlPipe],
  template: `
    <label>
      @if (shown(); as picture) {
        <img [src]="picture" alt="" />
      } @else if (path(); as there) {
        <img [src]="there | pictureUrl" alt="" />
      } @else {
        <span class="none"><mat-icon svgIcon="add_photo_alternate" /></span>
      }
      <span>{{ label() | translate }}</span>
      <input
        #file
        type="file"
        class="cdk-visually-hidden"
        accept="image/*"
        (change)="choose(file)"
      />
    </label>
  `,
  styles: `
    label {
      display: inline-flex;
      gap: 12px;
      align-items: center;
      cursor: pointer;
    }

    label:focus-within {
      outline: 2px solid var(--pri);
      outline-offset: 3px;
    }

    img,
    .none {
      display: grid;
      place-content: center;
      width: 84px;
      height: 64px;
      color: var(--mut);
      object-fit: contain;
      background: var(--tile);
      border: 1px solid var(--line);
      border-radius: min(var(--radius), 8px);
    }
  `,
})
export class PictureInput {
  private readonly messages = inject(MessageService);
  readonly label = input.required<string>();
  /** Where the picture of now is. */
  readonly path = input<string | null>(null);
  readonly shape = input<PictureShape>('own-shape');
  /** The new picture in base64. */
  readonly chosen = output<string>();
  private readonly picture = signal('');
  protected readonly shown = computed(
    () => this.picture() && `data:image/webp;base64,${this.picture()}`
  );

  protected async choose(box: HTMLInputElement) {
    const file = box.files?.[0];
    box.value = '';
    if (!file) return;
    try {
      this.picture.set(await shrinkPicture(file, this.shape()));
      this.chosen.emit(this.picture());
    } catch (err) {
      console.error('The picture could not be read', err);
      this.messages.done('product.picture_unreadable', { name: file.name });
    }
  }
}

import { Component, inject, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { shrinkPicture } from '@shared/shrink-picture';
import { ParcelsApi } from './parcels.api';

const MOST_PHOTOS_OF_ONE = 4;
const AT_ONCE = 3;

/** Takes photos, screenshots and texts of orders: chosen, dropped, pasted or from the camera. */
@Component({
  selector: 'app-parcel-intake',
  imports: [
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    TranslatePipe,
  ],
  host: { '(window:paste)': 'paste($event)' },
  template: `
    <section
      class="card"
      [class.over]="over()"
      (dragover)="$event.preventDefault(); over.set(true)"
      (dragleave)="over.set(false)"
      (drop)="drop($event)"
    >
      <div class="buttons">
        <button matButton="filled" type="button" [disabled]="left() > 0" (click)="camera.click()">
          <mat-icon svgIcon="add_photo_alternate" />
          {{ 'parcel.camera' | translate }}
        </button>
        <button matButton="outlined" type="button" [disabled]="left() > 0" (click)="files.click()">
          <mat-icon svgIcon="upload_file" />
          {{ 'parcel.choose' | translate }}
        </button>
        <button matButton="outlined" type="button" (click)="writing.set(!writing())">
          <mat-icon svgIcon="edit" />
          {{ 'parcel.text' | translate }}
        </button>
        <button matButton type="button" (click)="typeIn()">
          <mat-icon svgIcon="add" />
          {{ 'parcel.type_in' | translate }}
        </button>
        <input
          #camera
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          (change)="choose(camera)"
        />
        <input #files type="file" accept="image/*" multiple hidden (change)="choose(files)" />
      </div>
      <mat-checkbox [checked]="together()" (change)="together.set($event.checked)">
        {{ 'parcel.together' | translate }}
      </mat-checkbox>
      @if (left()) {
        <div role="status">
          <mat-progress-bar [value]="(100 * (all() - left())) / all()" />
          <span class="muted">{{ 'parcel.sending' | translate: { left: left() } }}</span>
        </div>
      } @else if (writing()) {
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'parcel.text_label' | translate }}</mat-label>
          <textarea
            #box
            matInput
            rows="6"
            maxlength="20000"
            [value]="text()"
            (input)="text.set(box.value)"
          ></textarea>
          <mat-hint>{{ 'parcel.text_hint' | translate }}</mat-hint>
        </mat-form-field>
        <div>
          <button
            matButton="filled"
            type="button"
            [disabled]="text().trim().length < 10 || busy()"
            (click)="sendText()"
          >
            {{ 'parcel.read_text' | translate }}
          </button>
        </div>
      } @else {
        <span class="muted desktop-only">{{ 'parcel.drop' | translate }}</span>
      }
    </section>
  `,
  styles: `
    section {
      display: grid;
      gap: 10px;
    }

    .over {
      border: 2px dashed var(--pri);
    }

    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
  `,
})
export class ParcelIntake {
  private readonly api = inject(ParcelsApi);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);

  /** Something new waits in the list. */
  readonly taken = output();
  protected readonly over = signal(false);
  protected readonly together = signal(false);
  protected readonly writing = signal(false);
  protected readonly text = signal('');
  protected readonly busy = signal(false);
  protected readonly all = signal(0);
  protected readonly left = signal(0);

  protected choose(box: HTMLInputElement) {
    const files = [...(box.files ?? [])];
    box.value = '';
    void this.send(files);
  }

  protected drop(event: DragEvent) {
    event.preventDefault();
    this.over.set(false);
    void this.send([...(event.dataTransfer?.files ?? [])]);
  }

  /** A screenshot from the clipboard. A text belongs to the field that the cursor is in. */
  protected paste(event: ClipboardEvent) {
    const files = [...(event.clipboardData?.files ?? [])];
    if (files.length) void this.send(files);
  }

  protected typeIn() {
    void this.router.navigate(['/parcels/list', 'new']);
  }

  private async send(files: File[]) {
    const photos = files.filter(x => x.type.startsWith('image/'));
    if (photos.length === 0 || this.left()) return;
    if (this.together() && photos.length > MOST_PHOTOS_OF_ONE)
      return this.messages.done('parcel.too_many_of_one', { most: MOST_PHOTOS_OF_ONE });
    const orders = this.together() ? [photos] : photos.map(x => [x]);
    this.all.set(orders.length);
    this.left.set(orders.length);
    let twice = 0;
    const waiting = [...orders];
    const work = async () => {
      for (let order = waiting.shift(); order; order = waiting.shift()) {
        try {
          const { seenBefore } = await this.api.takePhotos(await this.small(order));
          if (seenBefore) twice++;
        } catch {
          // Shown already, and the other photos go on
        }
        this.left.update(x => x - 1);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    this.together.set(false);
    if (twice) this.messages.done('parcel.seen_before', { count: twice });
    this.taken.emit();
  }

  /** A phone makes photos of 5 to 10 MB. They are made small here, before they go out. */
  private small = (files: File[]) =>
    Promise.all(
      files.map(async file => {
        try {
          return await shrinkPicture(file, 'paper');
        } catch (err) {
          console.error('The picture could not be read', err);
          this.messages.done('product.picture_unreadable', { name: file.name });
          throw err;
        }
      })
    );

  protected async sendText() {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const { seenBefore } = await this.api.takeText(this.text());
      if (seenBefore) this.messages.done('parcel.seen_before', { count: 1 });
      this.text.set('');
      this.writing.set(false);
      this.taken.emit();
    } catch {
      // The interceptor has shown and logged the error. The text stays.
    }
    this.busy.set(false);
  }
}

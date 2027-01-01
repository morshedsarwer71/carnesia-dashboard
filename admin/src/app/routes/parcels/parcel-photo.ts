import { Component, computed, effect, inject, input, resource, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ParcelsApi } from './parcels.api';

/** A photo of an order. Only staff get it, so it comes with the login and not by a link. */
@Component({
  selector: 'app-parcel-photo',
  imports: [TranslatePipe],
  template: `
    @if (address(); as address) {
      <button
        type="button"
        [class.large]="large()"
        [attr.aria-label]="'parcel.enlarge' | translate"
        [attr.aria-pressed]="large()"
        (click)="large.set(!large())"
      >
        <img [src]="address" [alt]="'parcel.photo' | translate" />
      </button>
    } @else if (photo.error()) {
      <p class="muted">{{ 'parcel.photo_gone' | translate }}</p>
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styles: `
    button {
      display: block;
      width: 100%;
      max-height: 65vh;
      padding: 0;
      overflow: auto;
      cursor: zoom-in;
      background: var(--tile);
      border: 1px solid var(--line);
      border-radius: min(var(--radius), 8px);
    }

    img {
      display: block;
      width: 100%;
      max-height: 65vh;
      object-fit: contain;
    }

    .large {
      cursor: zoom-out;
    }

    .large img {
      width: 220%;
      max-width: none;
      max-height: none;
    }

    /* On a phone the photo leaves room for the fields, to compare at a glance. */
    @media (width < 860px) {
      button,
      img {
        max-height: 34vh;
      }
    }
  `,
})
export class ParcelPhoto {
  private readonly api = inject(ParcelsApi);
  readonly parcel = input.required<number>();
  readonly reading = input.required<number>();
  protected readonly large = signal(false);
  protected readonly photo = resource({
    params: () => ({ parcel: this.parcel(), reading: this.reading() }),
    loader: ({ params }) => this.api.photo(params.parcel, params.reading),
  });
  protected readonly address = computed(() =>
    this.photo.hasValue() ? URL.createObjectURL(this.photo.value()) : ''
  );

  constructor() {
    effect(onCleanup => {
      const address = this.address();
      onCleanup(() => address && URL.revokeObjectURL(address));
    });
  }
}

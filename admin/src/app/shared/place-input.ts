import { Component, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';

export interface Place {
  latitude: number | null;
  longitude: number | null;
}

export const NO_PLACE: Place = { latitude: null, longitude: null };

const within = (value: number | null, most: number) => value === null || Math.abs(value) <= most;

/** Both numbers or neither, and only numbers that exist on a map. */
export const placeFits = ({ latitude, longitude }: Place) =>
  (latitude === null) === (longitude === null) && within(latitude, 90) && within(longitude, 180);

/** Latitude and longitude, typed or read from the phone of the person who stands there. */
@Component({
  selector: 'app-place-input',
  imports: [MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, TranslatePipe],
  template: `
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>{{ 'store.latitude' | translate }}</mat-label>
      <input
        #latitude
        matInput
        type="number"
        step="any"
        min="-90"
        max="90"
        [value]="place().latitude ?? ''"
        (input)="change({ latitude: read(latitude) })"
      />
    </mat-form-field>
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>{{ 'store.longitude' | translate }}</mat-label>
      <input
        #longitude
        matInput
        type="number"
        step="any"
        min="-180"
        max="180"
        [value]="place().longitude ?? ''"
        (input)="change({ longitude: read(longitude) })"
      />
    </mat-form-field>
    <button matButton type="button" [disabled]="finding()" (click)="find()">
      <mat-icon svgIcon="my_location" />
      {{ (finding() ? 'store.finding' : 'store.here') | translate }}
    </button>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
      gap: 8px 16px;
      align-items: center;
    }

    button {
      justify-self: start;
    }
  `,
})
export class PlaceInput {
  private readonly messages = inject(MessageService);

  readonly place = input.required<Place>();
  readonly changed = output<Place>();

  protected readonly finding = signal(false);

  protected read = ({ value }: HTMLInputElement) => (value === '' ? null : Number(value));
  protected change = (part: Partial<Place>) => this.changed.emit({ ...this.place(), ...part });

  protected find() {
    const failed = () => {
      this.finding.set(false);
      this.messages.done('store.no_place');
    };
    if (!navigator.geolocation) return failed();
    this.finding.set(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        this.finding.set(false);
        // Six places are about ten centimetres.
        this.changed.emit({
          latitude: Number(coords.latitude.toFixed(6)),
          longitude: Number(coords.longitude.toFixed(6)),
        });
      },
      failed,
      { enableHighAccuracy: true, timeout: 15_000 }
    );
  }
}

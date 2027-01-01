import { Component, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { SwitchListApi } from '@shared/switch-list.api';
import { Place } from './website.models';

const GROUPS = [
  {
    name: 'site.home_page',
    keys: ['top', 'slides', 'under-slides', 'wide', 'moving', 'top-categories'],
  },
  {
    name: 'site.other_pages',
    keys: [
      'product-page',
      'search-page',
      'brand',
      'campaign',
      'campaign-slides',
      'bunch',
      'combos',
    ],
  },
  { name: 'site.texts', keys: ['side-text', 'checkout-text'] },
];

/** Every place of the website that shows a banner or a text. */
@Component({
  selector: 'app-places',
  imports: [RouterLink, TranslatePipe, LoadProblem],
  template: `
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="places.reload()" />
    } @else {
      @for (group of groups(); track group.name) {
        <h2>{{ group.name | translate }}</h2>
        <div class="places">
          @for (place of group.places; track place.key) {
            <a class="card" [routerLink]="['/website/banners', place.key]">
              <strong>{{ 'place.' + place.key | translate }}</strong>
              <span class="muted">{{ 'place_about.' + place.key | translate }}</span>
              <span class="pill" [style.--k]="place.shown ? 'var(--c4)' : 'var(--mut)'">
                {{
                  (place.shown ? 'site.shown_of' : 'site.none_shown')
                    | translate: { shown: place.shown, total: place.total }
                }}
              </span>
            </a>
          }
        </div>
      } @empty {
        <p class="muted" role="status">{{ 'loading' | translate }}</p>
      }
    }
  `,
  styles: `
    h2 {
      margin: 8px 0 0;
      font-size: 18px;
    }

    .places {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
      gap: var(--gap);
    }

    .card {
      gap: 6px;
      align-content: start;
      justify-items: start;
      color: inherit;
      text-decoration: none;
    }
  `,
})
export class Places {
  private readonly api = inject(SwitchListApi);

  protected readonly places = resource({ loader: () => this.api.get<Place[]>('website/places') });
  protected readonly problem = problemOfResource(this.places);
  protected readonly groups = computed(() => {
    if (!this.places.hasValue()) return [];
    const all = new Map(this.places.value().map(x => [x.key, x]));
    return GROUPS.map(x => ({
      name: x.name,
      places: x.keys.flatMap(key => all.get(key) ?? []),
    })).filter(x => x.places.length);
  });
}

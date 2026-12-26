import { Component, inject } from '@angular/core';
import { LocalizationService } from './localization.service';

@Component({
  selector: 'app-region-selector',
  standalone: true,

  template: `
    <div class="country-selector">

      <select
        aria-label="Shopping country"
        [value]="region.country()"
        (change)="region.selectCountry($any($event.target).value)">

        @for (country of region.countries; track country.code) {

          <option
            [value]="country.code"
            [selected]="region.country() === country.code">

            {{ country.flag }} {{ country.shortName }}

          </option>

        }

      </select>

      <span class="country-arrow" aria-hidden="true">▾</span>

    </div>
  `,

  styles: [`
    :host {
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
    }

    .country-selector {
      position: relative;
      display: inline-flex;
      align-items: center;
      width: 76px;
    }

    select {
      appearance: none;
      -webkit-appearance: none;
      width: 100%;
      height: 30px;
      padding: 0 13px 0 3px;
      border: none;
      border-radius: 4px;
      background: transparent;
      color: inherit;
      font-family: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    select:hover {
      background: rgba(128, 128, 128, 0.08);
    }

    select:focus-visible {
      outline: 2px solid #f45d32;
      outline-offset: 2px;
    }

    .country-arrow {
      position: absolute;
      right: 2px;
      font-size: 10px;
      pointer-events: none;
    }

    option {
      background: white;
      color: #202124;
      font-size: 12px;
    }
  `]
})
export class RegionSelector {

  readonly region = inject(LocalizationService);

}
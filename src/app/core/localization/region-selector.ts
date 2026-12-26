import { Component, ElementRef, computed, inject, signal, HostListener } from '@angular/core';
import { LocalizationService } from './localization.service';

@Component({
  selector: 'app-region-selector',
  standalone: true,
  template: `
    <div class="country-selector" (focusout)="onFocusOut($event)">
      <button #trigger type="button" class="country-trigger"
        [attr.aria-label]="'Shopping country: ' + selected().name"
        [attr.aria-expanded]="open()" (click)="open.set(!open())"
        (keydown.escape)="open.set(false)">
        <img [src]="selected().flagUrl" alt="" width="20" height="14" />
        <span>{{ selected().shortName }}</span><span aria-hidden="true">▾</span>
      </button>
      @if (open()) {
        <div class="country-options" role="group" aria-label="Choose shopping country"
          (keydown.escape)="open.set(false); trigger.focus(); $event.stopPropagation()">
          @for (country of region.countries; track country.code) {
            <button type="button" [attr.aria-label]="country.name"
              [attr.aria-pressed]="region.country() === country.code"
              (click)="choose(country.code); trigger.focus()">
              <img [src]="country.flagUrl" alt="" width="20" height="14" />
              <span>{{ country.shortName }}</span>
            </button>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    :host { display: inline-flex; align-items: center; flex-shrink: 0; }
    .country-selector { position: relative; }
    button { font: inherit; font-size: 12px; font-weight: 600; color: #202124;
      display: flex; align-items: center; gap: 4px; border: 0; cursor: pointer;
      background: transparent; padding: 4px; min-height: 30px; white-space: nowrap; }
    .country-trigger { width: 76px; justify-content: center; }
    img { display: block; flex: 0 0 20px; object-fit: contain; }
    button:hover, button[aria-pressed="true"] { background: #f1f2f4; }
    button:focus-visible { outline: 2px solid #f45d32; outline-offset: 2px; }
    .country-options { position: absolute; top: calc(100% + 4px); right: 0;
      z-index: 1100; min-width: 88px; padding: 4px; background: white;
      border: 1px solid #e5e7eb; border-radius: 6px; box-shadow: 0 4px 14px #0002; }
    .country-options button { width: 100%; border-radius: 3px; }
  `]
})
export class RegionSelector {
  readonly region = inject(LocalizationService);
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly open = signal(false);
  readonly selected = computed(() =>
    this.region.countries.find(c => c.code === this.region.country()) ?? this.region.countries[0]!);

  choose(code: string): void {
    this.region.selectCountry(code);
    this.open.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }

  onFocusOut(event: FocusEvent): void {
    if (!this.host.nativeElement.contains(event.relatedTarget as Node | null)) this.open.set(false);
  }
}

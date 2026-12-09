import { Component, inject } from '@angular/core';
import { BrandThemeService } from './core/services/brand-theme.service';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `<router-outlet />`,
  styles: [`:host { display: block; min-height: 100vh; }`],
})
export class AppComponent {
  constructor() {
    inject(BrandThemeService).init();
  }
}

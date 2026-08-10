import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatBadgeModule } from '@angular/material/badge';
import { MatIconModule } from '@angular/material/icon';
import { BrandLinkComponent } from '../shared/brand-link.component';
import { SHOP_ROUTES } from '../core/shop/shop-routes.token';
import { ShopCartService } from '../core/services/shop-cart.service';

@Component({
  selector: 'qbc-shop-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    MatToolbarModule,
    MatButtonModule,
    MatBadgeModule,
    MatIconModule,
    BrandLinkComponent,
  ],
  template: `
    <mat-toolbar class="bar" color="primary">
      <qbc-brand-link [link]="shopRoutes.browse" variant="dark" />
      <span class="shop-tag">Shop</span>
      <span class="spacer"></span>
      <a mat-button [routerLink]="shopRoutes.browse">Browse</a>
      <a
        mat-button
        [routerLink]="shopRoutes.cart"
        [matBadge]="cartCount()"
        [matBadgeHidden]="cartCount() === 0"
        matBadgeColor="accent"
      >
        <mat-icon>shopping_cart</mat-icon>
        Cart
      </a>
      <a mat-button routerLink="/login">Staff login</a>
    </mat-toolbar>
    <main class="main"><router-outlet /></main>
  `,
  styles: `
    .bar {
      position: sticky;
      top: 0;
      z-index: 50;
      gap: 8px;
    }
    .shop-tag {
      margin-left: -4px;
      font-size: 0.875rem;
      opacity: 0.9;
      font-weight: 600;
    }
    .spacer {
      flex: 1;
    }
    .main {
      padding: 24px 20px 48px;
      max-width: 1100px;
      margin: 0 auto;
    }
  `,
})
export class ShopLayoutComponent {
  readonly shopRoutes = inject(SHOP_ROUTES);
  private readonly cart = inject(ShopCartService);
  readonly cartCount = computed(() => this.cart.totalQuantity());
}

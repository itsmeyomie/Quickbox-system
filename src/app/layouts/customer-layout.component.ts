import { Component, computed, inject } from '@angular/core';

import { RouterLink, RouterOutlet } from '@angular/router';

import { MatToolbarModule } from '@angular/material/toolbar';

import { MatButtonModule } from '@angular/material/button';

import { MatIconModule } from '@angular/material/icon';

import { MatBadgeModule } from '@angular/material/badge';

import { BrandLinkComponent } from '../shared/brand-link.component';

import { UserMenuComponent } from '../shared/user-menu.component';

import { TranslatePipe } from '../core/i18n/translate.pipe';

import { ShopCartService } from '../core/services/shop-cart.service';

import { CUSTOMER_SHOP_ROUTES } from '../core/shop/shop-routes.token';



@Component({

  selector: 'qbc-customer-layout',

  standalone: true,

  imports: [

    RouterOutlet,

    RouterLink,

    MatToolbarModule,

    MatButtonModule,

    MatIconModule,

    MatBadgeModule,

    BrandLinkComponent,

    UserMenuComponent,

    TranslatePipe,

  ],

  template: `

    <mat-toolbar class="bar" color="primary">

      <qbc-brand-link link="/customer/orders" variant="dark" class="brand" />

      <nav class="bar-nav" aria-label="Customer navigation">

        <a

          mat-icon-button

          class="nav-icon-btn"

          [routerLink]="shopRoutes.browse"

          [attr.aria-label]="'customer.shop' | t"

        >

          <mat-icon>storefront</mat-icon>

        </a>

        <a

          mat-icon-button

          class="nav-icon-btn"

          [routerLink]="shopRoutes.cart"

          [matBadge]="cartCount()"

          [matBadgeHidden]="cartCount() === 0"

          matBadgeColor="accent"

          [attr.aria-label]="'customer.cart' | t"

        >

          <mat-icon>shopping_cart</mat-icon>

        </a>

        <a

          mat-icon-button

          class="nav-icon-btn"

          routerLink="/customer/orders"

          [attr.aria-label]="'customer.ordersTitle' | t"

        >

          <mat-icon>list_alt</mat-icon>

        </a>

      </nav>

      <qbc-user-menu appearance="dark" [showLanguage]="true" />

    </mat-toolbar>

    <main class="main"><router-outlet /></main>

  `,

  styles: `

    .bar {

      position: sticky;

      top: 0;

      z-index: 50;

      gap: 4px;

      padding: 0 8px 0 4px;

      min-height: 56px;

      height: auto;

    }



    .brand {

      flex-shrink: 1;

      min-width: 0;

      max-width: 42%;

    }



    .bar-nav {

      display: flex;

      align-items: center;

      gap: 0;

      margin-left: auto;

      margin-right: 4px;

    }



    .nav-icon-btn {

      flex-shrink: 0;

      touch-action: manipulation;

    }



    :host ::ng-deep .nav-icon-btn .mat-badge-content {

      font-size: 10px;

      min-width: 16px;

      height: 16px;

      line-height: 16px;

    }



    .main {

      padding: 24px 20px 48px;

      max-width: 960px;

      margin: 0 auto;

    }



    @media (max-width: 768px) {

      .main {

        padding: 16px 12px 32px;

        padding-bottom: calc(32px + env(safe-area-inset-bottom, 0));

      }



      :host ::ng-deep .brand .qbc-brand-link-text {

        display: none;

      }



      :host ::ng-deep .brand qbc-brand-logo {

        width: 36px !important;

        height: 36px !important;

      }

    }

  `,

})

export class CustomerLayoutComponent {

  readonly shopRoutes = CUSTOMER_SHOP_ROUTES;

  private readonly cart = inject(ShopCartService);

  readonly cartCount = computed(() => this.cart.totalQuantity());

}



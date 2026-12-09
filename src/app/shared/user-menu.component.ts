import { UpperCasePipe } from '@angular/common';
import { Component, inject, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatBottomSheet, MatBottomSheetModule, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { AuthService } from '../core/services/auth.service';
import { I18nService } from '../core/i18n/i18n.service';
import { SupportedLanguage } from '../core/i18n/messages';
import { TranslatePipe } from '../core/i18n/translate.pipe';
import { LayoutBreakpointService } from '../core/services/layout-breakpoint.service';
import { portalLabel, roleLabel, userMenuLinks } from '../core/utils/role-label.util';
import { UserProfile } from '../core/models';
import { environment } from '../../environments/environment';

/** Shared account panel content (dropdown on desktop, bottom sheet on mobile). */
@Component({
  selector: 'qbc-user-menu-panel',
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    TranslatePipe,
    UpperCasePipe,
  ],
  template: `
    @if (user) {
      <div class="panel" [class.panel-sheet]="sheetMode">
        <div class="menu-header">
          <span class="avatar avatar-lg">{{ initials(user.displayName) }}</span>
          <div class="menu-header-text">
            <strong>{{ user.displayName }}</strong>
            <span class="menu-email">{{ user.email }}</span>
            <span class="menu-meta">{{ roleLabel(user.role) }} · {{ portalLabel(user.portal) }}</span>
            @if (user.customerPhone) {
              <span class="menu-meta">{{ user.customerPhone }}</span>
            }
            @if (memoryBackend) {
              <span class="menu-badge">Demo · Memory DB</span>
            }
          </div>
        </div>

        <mat-divider />

        <nav class="menu-links">
          @for (link of userMenuLinks(user.portal); track link.route) {
            <a class="menu-link" [routerLink]="link.route" (click)="onNavigate()">
              <mat-icon>{{ link.icon }}</mat-icon>
              <span>{{ link.label }}</span>
            </a>
          }
          <a class="menu-link" routerLink="/shop/browse" (click)="onNavigate()">
            <mat-icon>store</mat-icon>
            <span>{{ 'user.publicShop' | t }}</span>
          </a>
        </nav>

        @if (showLanguage) {
          <div class="menu-lang">
            <span class="lang-label">{{ 'user.language' | t }}</span>
            <div class="lang-chips">
              @for (lang of i18n.supportedLanguages(); track lang) {
                <button
                  type="button"
                  class="lang-chip"
                  [class.active]="i18n.language() === lang"
                  (click)="setLang(lang)"
                >
                  {{ lang | uppercase }}
                </button>
              }
            </div>
          </div>
          <mat-divider />
        }

        <a
          class="menu-link"
          [routerLink]="['/login']"
          [queryParams]="{ portal: user.portal }"
          (click)="onNavigate()"
        >
          <mat-icon>swap_horiz</mat-icon>
          <span>{{ 'user.switchPortal' | t }}</span>
        </a>

        <button type="button" class="menu-link menu-link-danger" (click)="signOut()">
          <mat-icon>logout</mat-icon>
          <span>{{ 'user.signOut' | t }}</span>
        </button>

        @if (sheetMode) {
          <button type="button" class="sheet-close" mat-stroked-button (click)="closeSheet()">
            {{ 'user.close' | t }}
          </button>
        }
      </div>
    }
  `,
  styles: `
    .panel {
      display: flex;
      flex-direction: column;
      min-width: 260px;
    }

    .panel-sheet {
      min-width: 0;
      padding-bottom: env(safe-area-inset-bottom, 0);
    }

    .menu-header {
      display: flex;
      gap: 12px;
      padding: 12px 16px 8px;
    }

    .menu-header-text {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      flex: 1;
    }

    .menu-header-text strong {
      font-size: 1rem;
      color: #0f172a;
    }

    .menu-email {
      font-size: 0.8rem;
      color: #475569;
      word-break: break-word;
    }

    .menu-meta {
      font-size: 0.75rem;
      color: #64748b;
    }

    .menu-badge {
      display: inline-block;
      margin-top: 4px;
      font-size: 0.65rem;
      font-weight: 700;
      text-transform: uppercase;
      color: #16a34a;
      background: #dcfce7;
      padding: 2px 8px;
      border-radius: 999px;
      width: fit-content;
    }

    .avatar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: var(--qbc-primary);
      color: #fff;
      font-size: 0.75rem;
      font-weight: 700;
      flex-shrink: 0;
    }

    .avatar-lg {
      width: 44px;
      height: 44px;
      font-size: 0.9rem;
    }

    .menu-links {
      display: flex;
      flex-direction: column;
      padding: 4px 0;
    }

    .menu-link {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 48px;
      padding: 0 16px;
      border: none;
      background: transparent;
      color: #0f172a;
      font: inherit;
      text-decoration: none;
      text-align: left;
      width: 100%;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }

    .menu-link:active {
      background: #f1f5f9;
    }

    .menu-link mat-icon {
      color: #64748b;
      flex-shrink: 0;
    }

    .menu-link-danger {
      color: #b91c1c;
    }

    .menu-link-danger mat-icon {
      color: #b91c1c;
    }

    .menu-lang {
      padding: 12px 16px 8px;
    }

    .lang-label {
      display: block;
      font-size: 0.75rem;
      font-weight: 600;
      color: #64748b;
      margin-bottom: 8px;
    }

    .lang-chips {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .lang-chip {
      min-height: 40px;
      min-width: 48px;
      padding: 8px 14px;
      border-radius: 999px;
      border: 1px solid #e2e8f0;
      background: #fff;
      font-weight: 600;
      font-size: 0.8rem;
      cursor: pointer;
    }

    .lang-chip.active {
      border-color: var(--qbc-primary);
      background: var(--qbc-primary-light);
      color: var(--qbc-primary);
    }

    .sheet-close {
      margin: 12px 16px 8px;
      width: calc(100% - 32px);
      min-height: 44px;
    }
  `,
})
export class UserMenuPanelComponent {
  private readonly auth = inject(AuthService);
  private readonly sheetRef = inject(MatBottomSheetRef<UserMenuPanelComponent>, { optional: true });
  readonly i18n = inject(I18nService);
  readonly memoryBackend = environment.dataBackend === 'memory';

  readonly roleLabel = roleLabel;
  readonly portalLabel = portalLabel;
  readonly userMenuLinks = userMenuLinks;

  @Input() user: UserProfile | null = null;
  @Input() showLanguage = false;
  @Input() sheetMode = false;

  initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  setLang(lang: SupportedLanguage): void {
    this.i18n.setLanguage(lang);
  }

  onNavigate(): void {
    this.sheetRef?.dismiss();
  }

  closeSheet(): void {
    this.sheetRef?.dismiss();
  }

  signOut(): void {
    this.sheetRef?.dismiss();
    this.auth.logout();
  }
}

@Component({
  selector: 'qbc-user-menu',
  standalone: true,
  imports: [
    MatButtonModule,
    MatMenuModule,
    MatIconModule,
    MatBottomSheetModule,
    UserMenuPanelComponent,
  ],
  template: `
    @if (auth.user(); as user) {
      @if (layout.isMobile()) {
        <button
          mat-button
          type="button"
          class="trigger trigger-mobile"
          [class.trigger-dark]="appearance === 'dark'"
          [attr.aria-label]="'Account menu for ' + user.displayName"
          (click)="openMobileSheet(user)"
        >
          <span class="avatar" aria-hidden="true">{{ initials(user.displayName) }}</span>
        </button>
      } @else {
        <button
          mat-button
          type="button"
          class="trigger"
          [class.trigger-dark]="appearance === 'dark'"
          [attr.aria-label]="'Account menu for ' + user.displayName"
          [matMenuTriggerFor]="desktopMenu"
        >
          <span class="avatar" aria-hidden="true">{{ initials(user.displayName) }}</span>
          <span class="trigger-text">
            <span class="trigger-name">{{ user.displayName }}</span>
            <span class="trigger-role">{{ roleLabel(user.role) }}</span>
          </span>
          <mat-icon class="chevron">expand_more</mat-icon>
        </button>
        <mat-menu #desktopMenu="matMenu" class="user-menu-panel" xPosition="before" yPosition="below">
          <qbc-user-menu-panel [user]="user" [showLanguage]="showLanguage" [sheetMode]="false" />
        </mat-menu>
      }
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-shrink: 0;
    }

    .trigger {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      max-width: 240px;
      border-radius: 999px;
      padding: 4px 10px 4px 4px !important;
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      color: #0f172a;
      min-height: 44px;
      min-width: 44px;
      line-height: 1.2;
      touch-action: manipulation;
    }

    .trigger {
      letter-spacing: 0;
      background: linear-gradient(180deg, #ffffff, #f3f5f9);
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08), inset 0 1px 0 #fff;
    }

    .trigger ::ng-deep .mdc-button__label {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .trigger-mobile {
      padding: 4px !important;
      border-radius: 50%;
      max-width: none;
    }

    .trigger-dark {
      border-color: rgba(255, 255, 255, 0.35);
      background: rgba(255, 255, 255, 0.12);
      color: #fff;
    }

    .trigger-dark .trigger-role {
      color: rgba(255, 255, 255, 0.85);
    }

    .trigger-dark .chevron {
      color: rgba(255, 255, 255, 0.9);
    }

    .trigger-text {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      min-width: 0;
      text-align: left;
    }

    .trigger-name {
      font-size: 0.875rem;
      font-weight: 600;
      max-width: 120px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .trigger-role {
      font-size: 0.7rem;
      color: #64748b;
    }

    .chevron {
      font-size: 20px;
      width: 20px;
      height: 20px;
    }

    .avatar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: radial-gradient(circle at 30% 25%, var(--qbc-primary-hi), var(--qbc-primary) 55%, var(--qbc-primary-lo));
      box-shadow: 0 4px 10px var(--qbc-primary-glow), inset 0 1px 2px rgba(255, 255, 255, 0.55);
      color: var(--qbc-on-primary);
      font-size: 0.8rem;
      font-weight: 700;
      flex-shrink: 0;
    }

    :host ::ng-deep .user-menu-panel.mat-mdc-menu-panel {
      max-width: min(100vw - 24px, 320px);
      border-radius: 12px;
    }

    :host ::ng-deep .user-menu-panel .mat-mdc-menu-content {
      padding: 0;
    }

    @media (max-width: 768px) {
      .avatar {
        width: 40px;
        height: 40px;
      }
    }
  `,
})
export class UserMenuComponent {
  readonly auth = inject(AuthService);
  readonly layout = inject(LayoutBreakpointService);
  private readonly bottomSheet = inject(MatBottomSheet);

  readonly roleLabel = roleLabel;

  @Input() appearance: 'light' | 'dark' = 'light';
  @Input() showLanguage = false;

  initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  openMobileSheet(user: UserProfile): void {
    const ref = this.bottomSheet.open(UserMenuPanelComponent, {
      panelClass: 'qbc-user-sheet',
      autoFocus: false,
      restoreFocus: true,
    });
    ref.instance.user = user;
    ref.instance.showLanguage = this.showLanguage;
    ref.instance.sheetMode = true;
  }
}

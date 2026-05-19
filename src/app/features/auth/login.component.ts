import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from '../../core/services/auth.service';
import { Portal } from '../../core/models';
import { DEMO_PASSWORD } from '../../core/data/demo-data';
import { environment } from '../../../environments/environment';
import { BRAND } from '../../core/brand.constants';
import { BrandLogoComponent } from '../../shared/brand-logo.component';

@Component({
  selector: 'qbc-login',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatSnackBarModule,
    BrandLogoComponent,
  ],
  template: `
    <div class="login-page">
      <mat-card class="login-card">
        <div class="brand-header">
          <qbc-brand-logo [width]="56" [height]="56" [fallbackFontSize]="20" />
          <div>
            <h1>{{ brand.nameFull }}</h1>
            <p>{{ brand.tagline }} · Sign in to your portal</p>
          </div>
        </div>
        <form [formGroup]="form" (ngSubmit)="submit()">
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Portal</mat-label>
            <mat-select formControlName="portal">
              <mat-option value="admin">Admin Operations</mat-option>
              <mat-option value="merchant">Merchant</mat-option>
              <mat-option value="driver">Driver</mat-option>
              <mat-option value="manager">Field Manager</mat-option>
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Email</mat-label>
            <input matInput type="email" formControlName="email" />
          </mat-form-field>
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Password</mat-label>
            <input matInput type="password" formControlName="password" />
          </mat-form-field>
          @if (error()) {
            <p class="error">{{ error() }}</p>
          }
          <button mat-flat-button color="primary" class="full-width submit" [disabled]="loading()">
            {{ loading() ? 'Signing in...' : 'Sign in' }}
          </button>
        </form>
        @if (demoMode) {
          <div class="demo-hint">
            <strong>Demo mode</strong> — Password: <code>{{ demoPassword }}</code><br />
            {{ demoAccounts }}
          </div>
        }
      </mat-card>
    </div>
  `,
  styles: [
    `
      .login-page {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: linear-gradient(135deg, var(--qbc-primary-light) 0%, var(--qbc-primary-surface) 50%);
      }
      .login-card { width: 100%; max-width: 420px; padding: 32px; }
      .brand-header { display: flex; gap: 16px; align-items: center; margin-bottom: 24px; }
      h1 { margin: 0; font-size: 1.25rem; color: var(--qbc-navy-dark); }
      p { margin: 4px 0 0; color: #6b7280; font-size: 0.875rem; }
      .submit { margin-top: 8px; height: 48px; }
      .error { color: #dc2626; font-size: 0.875rem; }
      .demo-hint {
        margin-top: 20px; padding: 12px; background: var(--qbc-primary-light);
        border-radius: 8px; font-size: 0.8rem; color: var(--qbc-primary-dark);
      }
      code { background: rgba(0,0,0,0.06); padding: 2px 6px; border-radius: 4px; }
    `,
  ],
})
export class LoginComponent {
  readonly brand = BRAND;
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly snack = inject(MatSnackBar);

  readonly demoMode = environment.useDemoMode;
  readonly demoPassword = DEMO_PASSWORD;
  readonly demoAccounts =
    'admin@quickbox.test · merchant@quickbox.test · driver@quickbox.test · manager@quickbox.test';
  readonly loading = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    portal: [this.route.snapshot.queryParamMap.get('portal') as Portal ?? 'admin', Validators.required],
    email: ['admin@quickbox.test', [Validators.required, Validators.email]],
    password: [DEMO_PASSWORD, Validators.required],
  });

  async submit(): Promise<void> {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.error.set('');
    const { email, password, portal } = this.form.getRawValue();
    const ok = await this.auth.login(email, password, portal);
    this.loading.set(false);
    if (ok) {
      this.snack.open(`Welcome to ${BRAND.nameFull}`, 'OK', { duration: 2500 });
      void this.router.navigateByUrl(this.auth.getPortalHome(portal));
    } else {
      this.error.set('Invalid email, password, or portal.');
    }
  }
}

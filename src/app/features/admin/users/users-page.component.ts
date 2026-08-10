import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { DataService } from '../../../core/services/data.service';
import { SystemUser, UserRole } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';
import {
  ADMIN_CREATABLE_ROLES,
  portalForRole,
  roleRequiresCustomerPhone,
  roleRequiresDriver,
  roleRequiresMerchant,
} from '../../../core/utils/role-portal.util';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'qbc-users-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    MatTableModule,
    MatSlideToggleModule,
    MatSnackBarModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  templateUrl: './users-page.component.html',
  styleUrl: './users-page.component.scss',
})
export class UsersPageComponent implements OnInit {
  private readonly data = inject(DataService);
  private readonly snack = inject(MatSnackBar);
  private readonly fb = inject(FormBuilder);

  readonly users = signal<SystemUser[]>([]);
  readonly columns = ['name', 'email', 'role', 'portal', 'link', 'active'];
  readonly roleOptions = ADMIN_CREATABLE_ROLES;
  readonly merchants = signal(this.data.getMerchants());
  readonly drivers = signal(this.data.getDrivers());
  readonly demoMode = environment.useDemoMode;

  readonly form = this.fb.nonNullable.group({
    displayName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    role: ['operations_manager' as UserRole, Validators.required],
    merchantId: [''],
    driverId: [''],
    customerPhone: [''],
  });

  readonly selectedRole = computed(() => this.form.controls.role.value);
  readonly needsMerchant = computed(() => roleRequiresMerchant(this.selectedRole()));
  readonly needsDriver = computed(() => roleRequiresDriver(this.selectedRole()));
  readonly needsCustomerPhone = computed(() => roleRequiresCustomerPhone(this.selectedRole()));
  readonly portalHint = computed(() => portalForRole(this.selectedRole()));

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    this.users.set(this.data.getSystemUsers());
    this.merchants.set(this.data.getMerchants());
    this.drivers.set(this.data.getDrivers());
  }

  createUser(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    try {
      this.data.createPortalUser({
        displayName: v.displayName,
        email: v.email,
        password: v.password,
        role: v.role,
        merchantId: v.merchantId || undefined,
        driverId: v.driverId || undefined,
        customerPhone: v.customerPhone || undefined,
      });
      this.form.reset({
        displayName: '',
        email: '',
        password: '',
        role: 'operations_manager',
        merchantId: '',
        driverId: '',
        customerPhone: '',
      });
      this.refresh();
      this.snack.open(`User ${v.email} created — they can sign in on the ${portalForRole(v.role)} portal`, 'OK', {
        duration: 5000,
      });
    } catch (e) {
      this.snack.open((e as Error).message, 'Dismiss', { duration: 6000 });
    }
  }

  toggleActive(u: SystemUser, active: boolean): void {
    if (u.active === active) return;
    this.data.toggleUserActive(u.id);
    this.refresh();
    this.snack.open(active ? 'User activated' : 'User deactivated', 'OK', { duration: 2000 });
  }

  merchantName(id?: string): string {
    if (!id) return '—';
    return this.data.getMerchant(id)?.name ?? id;
  }

  driverName(id?: string): string {
    if (!id) return '—';
    return this.data.getDriver(id)?.name ?? id;
  }
}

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
import { AsyncDataService } from '../../../core/services/async-data.service';
import { Driver, Merchant, SystemUser, UserRole } from '../../../core/models';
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
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);
  private readonly fb = inject(FormBuilder);

  readonly users = signal<SystemUser[]>([]);
  readonly columns = ['name', 'email', 'role', 'portal', 'link', 'active'];
  readonly roleOptions = ADMIN_CREATABLE_ROLES;
  readonly merchants = signal<Merchant[]>([]);
  readonly drivers = signal<Driver[]>([]);
  private readonly merchantNames = signal<Record<string, string>>({});
  private readonly driverNames = signal<Record<string, string>>({});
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

  async ngOnInit(): Promise<void> {
    await this.refresh();
  }

  async refresh(): Promise<void> {
    this.users.set(await this.data.getSystemUsers());
    const merchants = await this.data.getMerchants();
    const drivers = await this.data.getDrivers();
    this.merchants.set(merchants);
    this.drivers.set(drivers);
    this.merchantNames.set(Object.fromEntries(merchants.map((m) => [m.id, m.name])));
    this.driverNames.set(Object.fromEntries(drivers.map((d) => [d.id, d.name])));
  }

  async createUser(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    try {
      await this.data.createPortalUser({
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
      await this.refresh();
      this.snack.open(`User ${v.email} created — they can sign in on the ${portalForRole(v.role)} portal`, 'OK', {
        duration: 5000,
      });
    } catch (e) {
      this.snack.open((e as Error).message, 'Dismiss', { duration: 6000 });
    }
  }

  async toggleActive(u: SystemUser, active: boolean): Promise<void> {
    if (u.active === active) return;
    await this.data.toggleUserActive(u.id);
    await this.refresh();
    this.snack.open(active ? 'User activated' : 'User deactivated', 'OK', { duration: 2000 });
  }

  merchantName(id?: string): string {
    if (!id) return '—';
    return this.merchantNames()[id] ?? id;
  }

  driverName(id?: string): string {
    if (!id) return '—';
    return this.driverNames()[id] ?? id;
  }
}

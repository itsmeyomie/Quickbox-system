import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';

export interface FormField {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'select' | 'textarea';
  options?: { value: string; label: string }[];
  value?: string | number;
  required?: boolean;
  hint?: string;
  min?: number;
}

export interface FormDialogConfig {
  title: string;
  message?: string;
  submitLabel?: string;
  /** Red confirm button, for deletes. */
  danger?: boolean;
  fields?: FormField[];
}

export type FormValues = Record<string, string | number>;

/**
 * One small dialog for every "ask a few things, then do it" action (add, edit, receive, adjust,
 * move, confirm). Returns the entered values, or undefined if cancelled.
 */
@Component({
  selector: 'qbc-form-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>{{ cfg.title }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content>
        @if (cfg.message) { <p class="msg">{{ cfg.message }}</p> }
        @for (f of cfg.fields ?? []; track f.key) {
          <mat-form-field appearance="outline" class="full" subscriptSizing="dynamic">
            <mat-label>{{ f.label }}</mat-label>
            @switch (f.type) {
              @case ('select') {
                <mat-select [formControlName]="f.key">
                  @for (o of f.options ?? []; track o.value) { <mat-option [value]="o.value">{{ o.label }}</mat-option> }
                </mat-select>
              }
              @case ('textarea') { <textarea matInput rows="2" [formControlName]="f.key"></textarea> }
              @case ('number') { <input matInput type="number" [attr.min]="f.min ?? 0" [formControlName]="f.key" /> }
              @default { <input matInput [formControlName]="f.key" /> }
            }
            @if (f.hint) { <mat-hint>{{ f.hint }}</mat-hint> }
          </mat-form-field>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" (click)="ref.close()">Cancel</button>
        <button mat-flat-button color="primary" type="submit" [class.danger]="cfg.danger">{{ cfg.submitLabel ?? 'Save' }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .full { width: 100%; margin-bottom: 14px; }
    .msg { margin: 0 0 14px; color: var(--qbc-muted); }
    mat-dialog-content { min-width: min(420px, 80vw); padding-top: 8px !important; }
    .danger { background: #e11d48 !important; color: #fff !important; }
  `,
})
export class FormDialogComponent {
  readonly cfg = inject<FormDialogConfig>(MAT_DIALOG_DATA);
  readonly ref = inject(MatDialogRef<FormDialogComponent, FormValues>);
  readonly form = new FormGroup(
    Object.fromEntries(
      (this.cfg.fields ?? []).map((f) => [f.key, new FormControl(f.value ?? '', f.required ? Validators.required : [])])
    )
  );

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const out: FormValues = {};
    for (const f of this.cfg.fields ?? []) {
      const v = this.form.get(f.key)!.value;
      out[f.key] = f.type === 'number' ? Number(v) : typeof v === 'string' ? v.trim() : v;
    }
    this.ref.close(out);
  }
}

/** Opens the dialog and waits for the answer. */
export async function askForm(dialog: MatDialog, cfg: FormDialogConfig): Promise<FormValues | undefined> {
  return firstValueFrom(dialog.open<FormDialogComponent, FormDialogConfig, FormValues>(FormDialogComponent, { data: cfg, autoFocus: 'first-tabbable' }).afterClosed());
}

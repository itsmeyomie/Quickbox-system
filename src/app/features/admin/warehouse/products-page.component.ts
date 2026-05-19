import { Component, inject, signal } from '@angular/core';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataService } from '../../../core/services/data.service';
import { Product } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-products-page',
  standalone: true,
  imports: [MatTableModule, PageHeaderComponent, MatSnackBarModule],
  templateUrl: './products-page.component.html',
  styleUrl: './products-page.component.scss',
})
export class ProductsPageComponent {
  private readonly data = inject(DataService);
  private readonly snack = inject(MatSnackBar);

  readonly rows = signal<Product[]>([]);
  readonly columns = ['sku', 'name', 'merchant', 'totalStock', 'active'];

  constructor() {
    void this.snack;
    this.refresh();
  }

  refresh(): void {
    this.rows.set(this.data.getProducts());
  }

  totalFor(productId: string): number {
    return this.data.getTotalStockByProduct(productId);
  }
}

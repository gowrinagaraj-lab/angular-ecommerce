import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { OrderService, Order } from '../../services/order.service';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, ButtonModule, InputTextModule],
  templateUrl: './admin-orders.component.html',
  styleUrl: './admin-orders.component.css'
})
export class AdminOrdersComponent implements OnInit {
  orders: Order[] = [];
  cols: any[] = [];
  loading = true;
  error = '';
  expandedOrderId: string | null = null;
  
  generatingOtp = false;
  verifyingOtp = false;
  updatingStatus = false;
  savingShipment = false;
  syncingShipment = false;
  otpInput = '';
  shipmentDrafts: Record<string, { provider: 'Manual' | 'Shiprocket'; trackingNumber: string; trackingUrl: string; estimatedDeliveryDate: string }> = {};

  constructor(private orderService: OrderService) {}

  ngOnInit(): void {
    this.cols = [
      { field: 'sNo', header: 'S.No' },
      { field: '_id', header: 'Order ID' },
      { field: 'createdAt', header: 'Date' },
      { field: 'totalItems', header: 'Total Items' },
      { field: 'paymentMethod', header: 'Payment Method' },
      { field: 'paymentStatus', header: 'Payment Status' },
      { field: 'orderStatus', header: 'Order Status' },
      { field: 'totalAmount', header: 'Total' }
    ];
    this.fetchOrders();
  }

  fetchOrders(): void {
    this.loading = true;
    this.orderService.getAllOrders().subscribe({
      next: (res) => {
        this.orders = (res.data || []).map((order: any, index: number) => ({
          ...order,
          sNo: index + 1,
          totalItems: order.items ? order.items.length : 0
        }));
        this.orders.forEach((order) => this.shipmentDraft(order));
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.message || 'Failed to load orders.';
        this.loading = false;
      }
    });
  }

  toggleDetails(orderId: string): void {
    this.expandedOrderId = this.expandedOrderId === orderId ? null : orderId;
    this.otpInput = '';
  }

  statusClass(status: string | undefined): string {
    switch ((status || '').toLowerCase()) {
      case 'delivered': return 'badge-success';
      case 'cancelled': return 'badge-danger';
      case 'shipped': return 'badge-info';
      default: return 'badge-pending';
    }
  }

  isOnlinePayment(order: Order): boolean {
    return order.paymentMethod === 'CARD' || order.paymentMethod === 'UPI';
  }

  // Next step an admin can take, following Pending -> Processing -> Shipped -> Delivered.
  // Online orders reach Processing on their own once payment is confirmed.
  nextStatus(order: Order): 'Processing' | 'Shipped' | null {
    const status = order.orderStatus || 'Pending';

    if (status === 'Pending' && !this.isOnlinePayment(order)) {
      return 'Processing';
    }

    if (status === 'Processing') {
      return 'Shipped';
    }

    return null;
  }

  isAwaitingPayment(order: Order): boolean {
    return this.isOnlinePayment(order) && (order.orderStatus || 'Pending') === 'Pending' && order.paymentStatus !== 'Paid';
  }

  shipmentDraft(order: Order): { provider: 'Manual' | 'Shiprocket'; trackingNumber: string; trackingUrl: string; estimatedDeliveryDate: string } {
    if (!this.shipmentDrafts[order._id]) {
      this.shipmentDrafts[order._id] = {
        provider: order.shipment?.provider || 'Manual',
        trackingNumber: order.shipment?.trackingNumber || '',
        trackingUrl: order.shipment?.trackingUrl || '',
        estimatedDeliveryDate: order.shipment?.estimatedDeliveryDate?.slice(0, 10) || ''
      };
    }
    return this.shipmentDrafts[order._id];
  }

  saveShipment(order: Order, event: Event): void {
    event.stopPropagation();
    const draft = this.shipmentDraft(order);
    if (!draft.trackingNumber.trim()) {
      alert('Enter a tracking number before saving shipment details.');
      return;
    }
    this.savingShipment = true;
    this.orderService.assignShipment(order._id, draft).subscribe({
      next: (res) => {
        this.savingShipment = false;
        order.shipment = res.data?.shipment;
        alert(res.message || 'Shipment tracking details saved');
      },
      error: (err) => {
        this.savingShipment = false;
        alert(err.error?.message || 'Failed to save shipment details');
      }
    });
  }

  syncShipment(order: Order, event: Event): void {
    event.stopPropagation();
    this.syncingShipment = true;
    this.orderService.syncShipment(order._id).subscribe({
      next: (res) => {
        this.syncingShipment = false;
        order.shipment = res.data?.shipment;
        order.orderStatus = res.data?.orderStatus || order.orderStatus;
        alert(res.message || 'Shipment tracking synchronized');
      },
      error: (err) => {
        this.syncingShipment = false;
        alert(err.error?.message || 'Failed to synchronize shipment');
      }
    });
  }

  updateStatus(order: Order, event: Event): void {
    event.stopPropagation();
    const next = this.nextStatus(order);

    if (!next) {
      return;
    }

    this.updatingStatus = true;
    this.orderService.updateOrderStatus(order._id, next).subscribe({
      next: () => {
        this.updatingStatus = false;
        order.orderStatus = next;
        this.otpInput = '';
      },
      error: (err) => {
        this.updatingStatus = false;
        alert(err.error?.message || 'Failed to update order status');
      }
    });
  }

  generateOtp(order: Order, event: Event): void {
    event.stopPropagation();
    this.generatingOtp = true;
    this.orderService.generateDeliveryOtp(order._id).subscribe({
      next: (res) => {
        this.generatingOtp = false;
        const customerEmail = order.user?.email || 'the customer';
        alert(`OTP sent successfully to ${customerEmail}`);
      },
      error: (err) => {
        this.generatingOtp = false;
        alert(err.error?.message || 'Failed to generate OTP');
      }
    });
  }

  verifyOtp(orderId: string, event: Event): void {
    event.stopPropagation();
    if (!this.otpInput) {
      alert('Please enter OTP');
      return;
    }
    this.verifyingOtp = true;
    this.orderService.verifyDeliveryOtp(orderId, this.otpInput).subscribe({
      next: (res) => {
        this.verifyingOtp = false;
        alert(res.message || 'Order marked as delivered!');
        this.fetchOrders();
      },
      error: (err) => {
        this.verifyingOtp = false;
        alert(err.error?.message || 'Failed to verify OTP');
      }
    });
  }
}

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { getApiUrl } from '../config/api.config';

export interface ShippingAddress {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
}

export interface CheckoutPayload {
  shippingAddress: ShippingAddress;
  paymentMethod?: 'COD' | 'CARD' | 'UPI';
}

export interface OrderResponse {
  success: boolean;
  message: string;
  data?: any;
}

export interface OrderItem {
  product: string;
  name: string;
  price: number;
  quantity: number;
  subtotal: number;
}

export interface TrackingEvent {
  status: string;
  description: string;
  location?: string;
  occurredAt: string;
}

export interface Shipment {
  provider: 'Manual' | 'Shiprocket';
  trackingNumber: string;
  trackingUrl?: string;
  status: string;
  estimatedDeliveryDate?: string;
  lastSyncedAt?: string;
  events: TrackingEvent[];
}

export interface OrderTracking {
  orderId: string;
  orderStatus: string;
  shipment: Shipment | null;
  timeline: TrackingEvent[];
}

export interface Order {
  _id: string;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  paymentMethod: 'COD' | 'CARD' | 'UPI';
  paymentStatus?: string;
  orderStatus?: string;
  totalAmount: number;
  createdAt: string;
  user?: { _id: string, name: string, email: string };
  shipment?: Shipment;
  statusTimeline?: TrackingEvent[];
}

export interface OrdersResponse {
  success: boolean;
  message?: string;
  data: Order[];
}

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private apiUrl = getApiUrl('orders'); // Adjust backend port if needed

  constructor(private http: HttpClient) {}

  // POST /api/orders/checkout
  checkout(payload:any): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(`${this.apiUrl}/checkout`, payload);
  }

  // GET /api/orders - current user's order history
  getMyOrders(): Observable<OrdersResponse> {
    return this.http.get<OrdersResponse>(this.apiUrl);
  }

  // GET /api/orders/admin/all - all orders for admin
  getAllOrders(): Observable<OrdersResponse> {
    return this.http.get<OrdersResponse>(`${this.apiUrl}/admin/all`);
  }

  // POST /api/orders/:id/generate-delivery-otp
  generateDeliveryOtp(orderId: string): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(`${this.apiUrl}/${orderId}/generate-delivery-otp`, {});
  }

  // POST /api/orders/:id/verify-delivery-otp
  verifyDeliveryOtp(orderId: string, otp: string): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(`${this.apiUrl}/${orderId}/verify-delivery-otp`, { otp });
  }

  // PATCH /api/orders/:id/status - admin: Pending -> Processing (COD) or Processing -> Shipped
  updateOrderStatus(orderId: string, orderStatus: 'Processing' | 'Shipped'): Observable<OrderResponse> {
    return this.http.patch<OrderResponse>(`${this.apiUrl}/${orderId}/status`, { orderStatus });
  }

  // PATCH /api/orders/:id/shipment - admin assigns a courier and tracking number
  assignShipment(orderId: string, payload: {
    provider: 'Manual' | 'Shiprocket'; trackingNumber: string; trackingUrl?: string; estimatedDeliveryDate?: string;
  }): Observable<OrderResponse> {
    return this.http.patch<OrderResponse>(`${this.apiUrl}/${orderId}/shipment`, payload);
  }

  // POST /api/orders/:id/shipment/sync - admin refreshes Shiprocket tracking
  syncShipment(orderId: string): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(`${this.apiUrl}/${orderId}/shipment/sync`, {});
  }

  // GET /api/orders/:id/tracking - owner or admin
  getTracking(orderId: string): Observable<{ success: boolean; data: OrderTracking }> {
    return this.http.get<{ success: boolean; data: OrderTracking }>(`${this.apiUrl}/${orderId}/tracking`);
  }

  // PATCH /api/orders/:id/cancel
  cancelOrder(orderId: string): Observable<OrderResponse> {
    return this.http.patch<OrderResponse>(`${this.apiUrl}/${orderId}/cancel`, {});
  }

  // GET /api/orders/admin/stats
  getOrderStats(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/admin/stats`);
  }
}


export interface CreateOrderRequest {
  paymentMethod?: "Online" | "CashOnDelivery";
  shippingAddress: ShippingAddress;
  items: CreateOrderItem[];
}

export interface CreateOrderItem {
  productId: string;
  quantity: number;
}

export interface ShippingAddress {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  province: string;
  postalCode: string;
  country: string;
}

export interface OrderItemResponse {
  imageUrl?: string | null;
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface IndiaGstLine {
  productId: string;
  hsnCode: string;
  sellerName: string;
  sellerAddress: string;
  gstin: string;
  placeOfSupply: string;
  rate: number;
  taxableValue: number;
  sellerTaxStatus?: string;
  testTax?: number;
  cgst: number;
  sgst: number;
  utgst: number;
  igst: number;
  tax: number;
}

export interface OrderResponse {
  indiaGstLines?: IndiaGstLine[] | null;
  orderNumber?: string;
  returnStatus?: string | null;
  returnReason?: string | null;
  returnRequestedAtUtc?: string | null;
  returnEmailStatus?: string | null;
  returnAdminNote?: string | null;
  returnApprovedAtUtc?: string | null;
  returnReceivedAtUtc?: string | null;
  returnRejectedAtUtc?: string | null;
  returnRefundedAtUtc?: string | null;
  returnRefundReference?: string | null;
  returnRefundAmount?: number | null;

  id: string;
  customerName: string;
  email: string;
  shippingAddress: ShippingAddress;
  items: OrderItemResponse[];
  couponCode?: string;
  couponDiscount?: number;
  subtotal: number;
  shippingCost: number;
  tax: number;
  total: number;
  countryCode?: string;
  currencyCode?: string;
  status: string;
  paymentMethod?: string;
  paymentStatus: string;
  createdAtUtc: string;
}

export interface OrderHistoryResponse {
  items: OrderResponse[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

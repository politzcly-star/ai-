export interface PointPackage {
  id: string;
  points: number;
  bonusPoints: number;
  priceCny: number; // 单位：分
  enabled: boolean;
  sortOrder: number;
}

export interface PointPackageListResponse {
  packages: PointPackage[];
  currency: 'CNY';
  pointsPerCny: number;
}

export type PaymentMethod = 'alipay' | 'wechat';

export interface RechargeOrderRequest {
  packageId: string;
  paymentMethod: PaymentMethod;
}

export interface RechargeOrderResponse {
  orderId: string;
  points: number;
  bonusPoints: number;
  priceCny: number;
  qrCode?: string;
  codeUrl?: string;
  qrImageUrl?: string;
  prepayId?: string;
}

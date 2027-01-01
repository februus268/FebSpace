export type Discount = {code:string; percentOff:number; amount:number; listPrice:number};
export type Order = {
  id: string;
  orderCode: string;
  productId: string;
  productTitle: string;
  status: "PENDING" | "COMPLETED" | "CANCELLED";
  amount: number;
  voucher?: Discount;
  currentPrice: number;
  expiresAt: string | null;
  refunded: boolean;
  payment: {
    status: string;
    payosOrderCode: number;
    checkoutUrl: string | null;
    qrCode: string | null;
  } | null;
};

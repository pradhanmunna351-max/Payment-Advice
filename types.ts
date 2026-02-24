
export interface SellerOrder {
  order_release_id: string;
  order_line_id: string;
  seller_order_id: string;
  order_id_fk: string;
  created_on: string;
  style_id: string;
  seller_sku_code: string;
  order_status: string;
  cancellation_reason: string;
}

export interface SellerReturn {
  order_line_id: string;
  type: string;
  status: string;
}

export interface SalesRevenue {
  sale_order_code: string;
  seller_order_id: string;
  taxable_amount: string | number;
  igst: string | number;
  cgst: string | number;
  sgst: string | number;
  cess: string | number;
  total_amount: string | number;
}

export interface OrderFlow {
  sale_order_code: string;
  seller_order_id: string;
  taxable_amount: string | number;
  igst_amount: string | number;
  cgst_amount: string | number;
  sgst_amount: string | number;
  customer_paid_amt: string | number;
  total_settlement_fw: string | number;
}

export interface TaxReport {
  suborder_no: string;
  taxable_value: string | number;
  igst: string | number;
  cgst: string | number;
  sgst: string | number;
  cess: string | number;
  order_invoice_amount: string | number;
}

export enum MatchSource {
  SALES_REVENUE = 'Sales Revenue Packed',
  ORDER_FLOW = 'Order Flow',
  TAX_REPORT = 'Tax Report',
  NOT_FOUND = 'VALUE NOT FOUND'
}

export interface ReconciledOrder extends SellerOrder {
  Taxable_Amount: number;
  GST_Amount: number;
  Total_Amount: number;
  match_source: MatchSource;
  return_type?: string;
  return_status?: string;
}

export interface FileState {
  // Myntra Specific
  sellerOrders: SellerOrder[];
  sellerReturns: SellerReturn[];
  salesRevenue: SalesRevenue[];
  orderFlow: OrderFlow[];
  pgForwardSettled: any[];
  pgReverseSettled: any[];
  gstrRto: any[];
  gstrRt: any[];
  
  // Ajio Specific
  ajioDropshipOrders: any[];
  ajioDropshipRtv: any[];
  ajioSoa: any[];

  // Zoho Specific
  zohoInvoices: any[];
  zohoCreditNotes: any[];
  zohoBills: any[];
  zohoVendorCredits: any[];
  zohoStatement: any[];
}

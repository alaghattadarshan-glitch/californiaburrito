export interface FilterState {
  start_date: string;
  end_date: string;
  outlets: string[];
  groups: string[];
  order_types: string[];
  settlements: string[];
}

export interface MetaResponse {
  brand: string;
  min_date: string;
  max_date: string;
  outlets: string[];
  groups: string[];
  order_types: string[];
  settlements: string[];
}

export interface SummaryResponse {
  total_records: number;
  total_orders: number;
  total_revenue: number;
  total_units: number;
  avg_order_value: number;
  avg_items_per_order: number;
  top_outlet: string | null;
  top_outlet_revenue: number;
}

export interface TrendPoint {
  period: string;
  revenue: number;
  orders: number;
  units: number;
}

export interface OutletMetric {
  outlet: string;
  revenue: number;
  orders: number;
  units: number;
  aov: number;
}

export interface GroupMetric {
  group: string;
  revenue: number;
  units: number;
  line_items: number;
}

export interface OrderTypeMetric {
  order_type: string;
  revenue: number;
  orders: number;
}

export interface SettlementMetric {
  settlement: string;
  revenue: number;
  orders: number;
}

export interface TopItemMetric {
  item: string;
  group: string;
  revenue: number;
  units: number;
}

export interface HourlyMetric {
  hour: number;
  orders: number;
  revenue: number;
}

export interface SalesRecord {
  BillNo: number;
  Outlet_Name: string;
  Order_Datetime: string;
  Group: string;
  Order_Type: string;
  Item: string;
  Price: number;
  Quantity: number;
  Settlement: string;
  line_revenue: number;
}

export interface RecordsResponse {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  items: SalesRecord[];
}

export type BusinessType =
  | 'retail'
  | 'gym'
  | 'restaurant'
  | 'salon'
  | 'coaching'
  | 'wholesale'
  | 'service'
  | 'other'

export type MembershipRole = 'owner' | 'admin' | 'manager' | 'staff'
export type MembershipStatus = 'active' | 'invited' | 'suspended'

export interface Profile {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  created_at: string
  updated_at: string
}

export interface OperatingHours {
  [day: string]: { open: string; close: string; closed?: boolean } | undefined
}

export interface Business {
  id: string
  owner_id: string
  name: string
  slug: string
  business_type: BusinessType
  logo_url: string | null
  contact_email: string | null
  contact_phone: string | null
  address: string | null
  currency: string
  timezone: string
  operating_hours: OperatingHours
  is_active: boolean
  upi_vpa: string | null
  created_at: string
  updated_at: string
}

export interface BusinessMembership {
  id: string
  business_id: string
  user_id: string | null
  invited_email: string | null
  role: MembershipRole
  permissions: Record<string, unknown>
  status: MembershipStatus
  department: string | null
  phone: string | null
  joining_date: string
  commission_rate: number
  created_at: string
  updated_at: string
}

export interface BusinessSettings {
  business_id: string
  enabled_modules: string[]
  settings: Record<string, unknown>
  updated_at: string
}

export interface IndustryModule {
  key: string
  business_type: BusinessType
  label: string
  description: string | null
  is_core: boolean
  sort_order: number
}

export interface Customer {
  id: string
  business_id: string
  name: string
  phone: string | null
  email: string | null
  customer_type: string | null
  address: string | null
  notes: string | null
  tags: string[]
  guardian_name: string | null
  guardian_phone: string | null
  guardian_email: string | null
  roll_number: string | null
  credit_limit: number | null
  archived_at: string | null
  created_at: string
  updated_at: string
}

export interface Product {
  id: string
  business_id: string
  name: string
  sku: string | null
  category: string | null
  supplier: string | null
  description: string | null
  cost_price: number
  selling_price: number
  stock_quantity: number
  reorder_level: number
  unit: string
  archived_at: string | null
  created_at: string
  updated_at: string
}

export interface MenuItem {
  id: string
  business_id: string
  name: string
  category: string | null
  description: string | null
  price: number
  is_available: boolean
  archived_at: string | null
  created_at: string
  updated_at: string
}

export type TableStatus = 'available' | 'occupied' | 'reserved' | 'cleaning'

export interface RestaurantTable {
  id: string
  business_id: string
  table_number: string
  capacity: number
  status: TableStatus
  created_at: string
  updated_at: string
}

export type OrderType = 'retail' | 'dine_in' | 'takeaway' | 'delivery'

export type OrderStatus =
  | 'draft'
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'ready'
  | 'completed'
  | 'cancelled'
  | 'refunded'
export type OrderPaymentStatus = 'unpaid' | 'partial' | 'paid' | 'refunded'

export interface Order {
  id: string
  business_id: string
  customer_id: string | null
  order_number: string
  status: OrderStatus
  payment_status: OrderPaymentStatus
  subtotal: number
  discount: number
  discount_reason: string | null
  tax: number
  total: number
  notes: string | null
  order_type: OrderType
  table_id: string | null
  created_at: string
  updated_at: string
}

export interface OrderItem {
  id: string
  order_id: string
  product_id: string | null
  menu_item_id: string | null
  membership_plan_id: string | null
  service_id: string | null
  course_id: string | null
  product_name: string
  unit_price: number
  quantity: number
  line_total: number
  created_at: string
}

export interface MembershipPlan {
  id: string
  business_id: string
  name: string
  description: string | null
  duration_days: number
  price: number
  is_active: boolean
  archived_at: string | null
  created_at: string
  updated_at: string
}

export type MembershipStatusValue = 'active' | 'cancelled'

export interface CustomerMembership {
  id: string
  business_id: string
  customer_id: string
  membership_plan_id: string | null
  plan_name: string
  starts_on: string
  ends_on: string
  status: MembershipStatusValue
  order_id: string | null
  trainer_id: string | null
  created_at: string
  updated_at: string
}

export interface AttendanceLog {
  id: string
  business_id: string
  customer_id: string
  checked_in_at: string
  checked_in_by: string | null
  created_at: string
}

export interface Service {
  id: string
  business_id: string
  name: string
  description: string | null
  duration_minutes: number
  price: number
  is_active: boolean
  archived_at: string | null
  created_at: string
  updated_at: string
}

export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show'

export interface Appointment {
  id: string
  business_id: string
  customer_id: string
  service_id: string | null
  staff_id: string | null
  starts_at: string
  ends_at: string
  status: AppointmentStatus
  notes: string | null
  created_at: string
  updated_at: string
}

export interface Course {
  id: string
  business_id: string
  name: string
  description: string | null
  batch_name: string | null
  duration_days: number
  price: number
  is_active: boolean
  archived_at: string | null
  created_at: string
  updated_at: string
}

export type EnrollmentStatusValue = 'active' | 'cancelled'

export interface StudentEnrollment {
  id: string
  business_id: string
  customer_id: string
  course_id: string | null
  course_name: string
  starts_on: string
  ends_on: string
  status: EnrollmentStatusValue
  order_id: string | null
  created_at: string
  updated_at: string
}

export interface ProductPriceTier {
  id: string
  business_id: string
  product_id: string
  min_quantity: number
  unit_price: number
  created_at: string
}

export interface Supplier {
  id: string
  business_id: string
  name: string
  contact_name: string | null
  phone: string | null
  email: string | null
  address: string | null
  credit_terms_days: number
  notes: string | null
  archived_at: string | null
  created_at: string
  updated_at: string
}

export type RestockPaymentStatus = 'unpaid' | 'partial' | 'paid'

export interface StockRestock {
  id: string
  business_id: string
  supplier_id: string | null
  product_id: string
  quantity: number
  cost_price: number
  total_cost: number
  payment_status: RestockPaymentStatus
  notes: string | null
  created_by: string | null
  created_at: string
}

export type ServiceJobStatus = 'enquiry' | 'quoted' | 'scheduled' | 'in_progress' | 'completed' | 'cancelled'

export interface ServiceJob {
  id: string
  business_id: string
  customer_id: string
  service_id: string | null
  title: string
  description: string | null
  status: ServiceJobStatus
  quoted_amount: number | null
  scheduled_at: string | null
  created_at: string
  updated_at: string
}

export interface CourseFeeItem {
  id: string
  business_id: string
  course_id: string
  label: string
  amount: number
  due_days_after_start: number
  sort_order: number
  created_at: string
}

export type EnrollmentFeeStatus = 'pending' | 'paid'

export interface EnrollmentFee {
  id: string
  business_id: string
  enrollment_id: string
  label: string
  amount: number
  due_date: string
  status: EnrollmentFeeStatus
  paid_at: string | null
  created_at: string
}

export type ClassAttendanceStatus = 'present' | 'absent' | 'late'

export interface ClassAttendance {
  id: string
  business_id: string
  course_id: string
  customer_id: string
  session_date: string
  status: ClassAttendanceStatus
  marked_by: string | null
  created_at: string
  updated_at: string
}

export interface Expense {
  id: string
  business_id: string
  expense_date: string
  category: string | null
  vendor: string | null
  description: string | null
  amount: number
  payment_method: string | null
  created_at: string
  updated_at: string
}

export type QuotationStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'converted'

export interface QuotationLineItem {
  description: string
  quantity: number
  unit_price: number
}

export interface Quotation {
  id: string
  business_id: string
  customer_id: string | null
  quote_number: string
  title: string
  items: QuotationLineItem[]
  subtotal: number
  discount: number
  tax: number
  total: number
  status: QuotationStatus
  valid_until: string | null
  notes: string | null
  order_id: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export type LeadStage = 'new' | 'contacted' | 'qualified' | 'won' | 'lost'

export interface Lead {
  id: string
  business_id: string
  name: string
  phone: string | null
  email: string | null
  source: string | null
  stage: LeadStage
  notes: string | null
  assigned_to: string | null
  converted_customer_id: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'other'

export interface Payment {
  id: string
  business_id: string
  order_id: string
  amount: number
  method: PaymentMethod
  reference: string | null
  notes: string | null
  received_at: string
  recorded_by: string | null
  created_at: string
}

export type TaskStatus = 'open' | 'in_progress' | 'done' | 'cancelled'
export type TaskPriority = 'low' | 'medium' | 'high'

export interface Task {
  id: string
  business_id: string
  title: string
  description: string | null
  assignee_id: string | null
  due_date: string | null
  priority: TaskPriority
  status: TaskStatus
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface Notification {
  id: string
  business_id: string
  user_id: string | null
  type: string
  title: string
  body: string | null
  link: string | null
  created_at: string
}

/** Args for the `create_business` RPC (see supabase/migrations/0001_core_multitenant.sql). */
export interface CreateBusinessArgs {
  p_name: string
  p_slug: string
  p_business_type: BusinessType
  p_currency?: string
  p_timezone?: string
  p_contact_email?: string | null
  p_contact_phone?: string | null
  p_address?: string | null
  p_operating_hours?: OperatingHours
  p_enabled_modules?: string[]
  p_logo_url?: string | null
}

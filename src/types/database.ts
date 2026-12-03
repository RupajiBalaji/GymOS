export type AppRole = 'platform_admin' | 'gym_owner' | 'gym_desk';
export type MemberState = 'pending' | 'active' | 'removed' | 'shifted_out';
export type MembershipState =
  | 'pending'
  | 'no_plan'
  | 'active'
  | 'expiring'
  | 'expired'
  | 'removed'
  | 'shifted_out';
export type ShiftStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed';
export type PaymentMode = 'cash' | 'upi' | 'card' | 'bank' | 'other';
export type CheckinMethod = 'qr' | 'desk';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface Gym {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  address: string | null;
  phone: string | null;
  lat: number | null;
  lng: number | null;
  geofence_enforced: boolean;
  geofence_radius_m: number;
  capacity: number;
  is_active: boolean;
  created_at: string;
}

export interface GymSecret {
  gym_id: string;
  checkin_key: string;
  rotated_at: string;
}

export interface Profile {
  id: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  dob: string | null;
  gender: string | null;
  height_cm: number | null;
  goal: string | null;
  created_at: string;
}

export interface StaffRole {
  id: string;
  user_id: string;
  gym_id: string | null;
  role: AppRole;
  created_at: string;
}

export interface Member {
  id: string;
  gym_id: string;
  user_id: string | null;
  full_name: string;
  phone: string | null;
  email: string | null;
  emergency_contact: string | null;
  notes: string | null;
  state: MemberState;
  joined_on: string;
  removed_at: string | null;
  removed_reason: string | null;
  created_by: string | null;
  created_at: string;
}

export interface MemberOverview extends Member {
  current_ends_on: string | null;
  current_plan: string | null;
  last_checkin_at: string | null;
  membership_state: MembershipState;
}

export interface Plan {
  id: string;
  gym_id: string;
  name: string;
  duration_days: number;
  price_paise: number;
  is_active: boolean;
  created_at: string;
}

export interface Subscription {
  id: string;
  gym_id: string;
  member_id: string;
  plan_id: string | null;
  plan_name: string;
  amount_paise: number;
  starts_on: string;
  ends_on: string;
  payment_mode: PaymentMode;
  note: string | null;
  recorded_by: string | null;
  recorded_at: string;
  is_void: boolean;
  voided_by: string | null;
  voided_at: string | null;
  void_reason: string | null;
}

export interface Checkin {
  id: string;
  gym_id: string;
  member_id: string;
  user_id: string | null;
  checked_in_at: string;
  checkin_date: string;
  method: CheckinMethod;
}

export interface ShiftRequest {
  id: string;
  user_id: string | null;
  from_member_id: string;
  from_gym_id: string;
  to_gym_id: string;
  new_member_id: string | null;
  status: ShiftStatus;
  reason: string | null;
  decision_note: string | null;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface Announcement {
  id: string;
  gym_id: string;
  title: string;
  body: string | null;
  created_by: string | null;
  created_at: string;
}

export interface AuditEvent {
  id: number;
  gym_id: string | null;
  actor_id: string | null;
  action: string;
  entity: string | null;
  entity_id: string | null;
  meta: Record<string, unknown>;
  created_at: string;
}

export interface Exercise {
  id: string;
  name: string;
  muscle_group: string;
  is_global: boolean;
  created_by: string | null;
}

export interface WorkoutSession {
  id: string;
  user_id: string;
  gym_id: string | null;
  performed_on: string;
  title: string | null;
  muscle_groups: string[];
  duration_min: number | null;
  notes: string | null;
  created_at: string;
}

export interface WorkoutSet {
  id: string;
  user_id: string;
  session_id: string;
  exercise_id: string | null;
  exercise_name: string;
  set_no: number;
  reps: number | null;
  weight_kg: number | null;
}

export interface FoodItem {
  id: string;
  name: string;
  serving_desc: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  is_global: boolean;
  created_by: string | null;
}

export interface MealLog {
  id: string;
  user_id: string;
  logged_on: string;
  meal_type: MealType;
  food_item_id: string | null;
  name: string;
  qty: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  created_at: string;
}

export interface DietTarget {
  user_id: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  water_ml: number;
}

export interface WaterLog {
  user_id: string;
  logged_on: string;
  ml: number;
}

export interface BodyMetric {
  id: string;
  user_id: string;
  measured_on: string;
  weight_kg: number | null;
  body_fat_pct: number | null;
}

// RPC Return Types
export interface GymDashboardData {
  active_members: number;
  expiring_7d: number;
  expired_30d: number;
  pending: number;
  new_30d: number;
  checkins_today: number;
  in_gym_now: number;
  shifted_out_30d: number;
  shifted_in_30d: number;
  removed_30d: number;
  retention_30d: number | null;
  daily_checkins: { date: string; count: number }[];
  churn_reasons: { reason: string; count: number }[];
}

export interface GymPeakHour {
  dow: number;
  hour: number;
  visits: number;
}

export interface GymAtRiskMember {
  member_id: string;
  full_name: string;
  phone: string | null;
  last_checkin_at: string | null;
  days_since: number | null;
  ends_on: string | null;
}

export interface GymStaffMember {
  user_id: string;
  role: AppRole;
  full_name: string | null;
  email: string;
  created_at: string;
}

export interface PlatformOverviewGym {
  gym_id: string;
  name: string;
  city: string | null;
  active_members: number;
  expiring_7d: number;
  checkins_today: number;
  checkins_30d: number;
  shifted_in_30d: number;
  shifted_out_30d: number;
}

export interface MyStats {
  total_visits: number;
  visits_30d: number;
  current_streak: number;
  longest_streak: number;
}

export type QrCheckinStatus =
  | 'ok'
  | 'already'
  | 'expired'
  | 'not_member'
  | 'pending_activation'
  | 'bad_key'
  | 'gym_not_found'
  | 'unauthenticated'
  | 'location_required'
  | 'too_far';

export interface QrCheckinResult {
  status: QrCheckinStatus;
  gym?: string;
  gym_id?: string;
  member_id?: string;
  member_name?: string;
  ends_on?: string;
  days_left?: number;
  last_ends_on?: string | null;
  distance_m?: number;
}

export interface StaffRoleWithGym {
  gym_id: string;
  slug: string;
  name: string;
  role: AppRole;
}

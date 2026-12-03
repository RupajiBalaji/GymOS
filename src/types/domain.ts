export * from './database';
import type {
  Announcement,
  AuditEvent,
  BodyMetric,
  Checkin,
  DietTarget,
  Exercise,
  FoodItem,
  Gym,
  GymSecret,
  MealLog,
  Member,
  Plan,
  Profile,
  ShiftRequest,
  StaffRole,
  Subscription,
  WaterLog,
  WorkoutSession,
  WorkoutSet,
} from './database';

export interface MockUser {
  id: string;
  email: string;
  password_hash: string;
  must_change_password: boolean;
  created_at: string;
}

export type SimulatedLocationMode = 'near' | 'far' | 'denied';

export interface GymOSDatabase {
  version: number;
  seeded_on: string;
  user_modified: boolean;
  next_audit_id: number;
  users: MockUser[];
  profiles: Profile[];
  staff_roles: StaffRole[];
  gyms: Gym[];
  gym_secrets: GymSecret[];
  plans: Plan[];
  members: Member[];
  subscriptions: Subscription[];
  checkins: Checkin[];
  shift_requests: ShiftRequest[];
  announcements: Announcement[];
  audit_events: AuditEvent[];
  exercises: Exercise[];
  workout_sessions: WorkoutSession[];
  workout_sets: WorkoutSet[];
  food_items: FoodItem[];
  meal_logs: MealLog[];
  diet_targets: DietTarget[];
  water_logs: WaterLog[];
  body_metrics: BodyMetric[];
}

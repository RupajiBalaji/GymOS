import { z } from 'zod';

export const indianPhoneRegex = /^[6-9]\d{9}$/;
export const slugRegex = /^[a-z0-9-]{3,40}$/;

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const signupSchema = z.object({
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
  phone: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || indianPhoneRegex.test(v), 'Enter a valid 10-digit Indian mobile number'),
  consent: z.literal(true, {
    errorMap: () => ({ message: 'You must agree to the Terms & Privacy Policy' }),
  }),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

export const changePasswordSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters').max(72),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const memberSchema = z.object({
  full_name: z.string().trim().min(2, 'Name is required').max(80),
  phone: z.string().trim().regex(indianPhoneRegex, 'Enter a valid 10-digit mobile number'),
  email: z
    .string()
    .trim()
    .email('Enter a valid email')
    .optional()
    .or(z.literal('')),
  emergency_contact: z.string().trim().max(100).optional().or(z.literal('')),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
  joined_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const recordSubscriptionSchema = z.object({
  member_id: z.string().uuid(),
  plan_id: z.string().uuid('Select a plan'),
  starts_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid start date'),
  amount_rupees: z.coerce.number().min(0, 'Amount must be 0 or more').max(1000000),
  payment_mode: z.enum(['cash', 'upi', 'card', 'bank', 'other']),
  note: z.string().trim().max(300).optional().or(z.literal('')),
});

export const voidSubscriptionSchema = z.object({
  subscription_id: z.string().uuid(),
  reason: z.string().trim().min(2, 'Please provide a reason').max(250),
});

export const removeMemberSchema = z.object({
  member_id: z.string().uuid(),
  reason: z.string().trim().min(2, 'Please select or enter a reason').max(250),
});

export const planSchema = z.object({
  name: z.string().trim().min(2, 'Plan name must be 2–40 chars').max(40),
  duration_days: z.coerce.number().int().min(1, 'Min 1 day').max(1100, 'Max 1100 days'),
  price_rupees: z.coerce.number().min(0, 'Price must be >= 0').max(1000000),
  is_active: z.boolean().default(true),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(80, 'Max 80 characters'),
  body: z.string().trim().max(500, 'Max 500 characters').optional().or(z.literal('')),
});

export const gymSettingsSchema = z.object({
  name: z.string().trim().min(2, 'Gym name is required').max(80),
  city: z.string().trim().max(60).optional().or(z.literal('')),
  address: z.string().trim().max(200).optional().or(z.literal('')),
  phone: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine((v) => !v || indianPhoneRegex.test(v), 'Enter a valid 10-digit mobile number'),
  capacity: z.coerce.number().int().min(1).max(10000),
  geofence_enforced: z.boolean(),
  geofence_radius_m: z.coerce.number().int().min(30).max(2000),
  lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  lng: z.coerce.number().min(-180).max(180).nullable().optional(),
});

export const addStaffSchema = z.object({
  full_name: z.string().trim().min(2, 'Name is required').max(80),
  email: z.string().trim().email('Enter a valid email'),
});

export const requestShiftSchema = z.object({
  from_member_id: z.string().uuid(),
  to_gym_id: z.string().uuid(),
  reason: z.string().trim().max(300).optional().or(z.literal('')),
});

export const decideShiftSchema = z.object({
  request_id: z.string().uuid(),
  approve: z.boolean(),
  note: z.string().trim().max(300).optional().or(z.literal('')),
});

export const createGymWizardSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().regex(slugRegex, 'Slug must be 3–40 lowercase letters, numbers, or hyphens'),
  city: z.string().trim().min(2).max(60),
  address: z.string().trim().max(200).optional().or(z.literal('')),
  phone: z.string().trim().regex(indianPhoneRegex, 'Enter a valid 10-digit phone number'),
  capacity: z.coerce.number().int().min(1).max(10000),
  owner_name: z.string().trim().min(2).max(80),
  owner_email: z.string().trim().email('Valid owner email required'),
  plans: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(40),
        duration_days: z.coerce.number().int().min(1).max(1100),
        price_rupees: z.coerce.number().min(0),
      }),
    )
    .min(1, 'Include at least one plan'),
});

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine((v) => !v || indianPhoneRegex.test(v), 'Enter a valid 10-digit mobile number'),
  dob: z.string().optional().or(z.literal('')),
  gender: z.enum(['male', 'female', 'other', '']).optional(),
  height_cm: z.coerce.number().min(80).max(260).nullable().optional(),
  goal: z.string().trim().max(120).optional().or(z.literal('')),
});

export const dietTargetsSchema = z.object({
  calories: z.coerce.number().int().min(800).max(8000),
  protein_g: z.coerce.number().int().min(20).max(500),
  carbs_g: z.coerce.number().int().min(0).max(1000),
  fat_g: z.coerce.number().int().min(10).max(400),
  water_ml: z.coerce.number().int().min(500).max(10000),
});

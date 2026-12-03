export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';
export type WeightGoal = 'lose' | 'maintain' | 'gain';

export interface MifflinInput {
  weightKg: number;
  heightCm: number;
  ageYears: number;
  sex: 'male' | 'female' | 'other';
  activity: ActivityLevel;
  goal: WeightGoal;
}

const ACTIVITY_MULT: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

const GOAL_OFFSET: Record<WeightGoal, number> = {
  lose: -400,
  maintain: 0,
  gain: 300,
};

export function estimateMifflinStJeor(input: MifflinInput) {
  const { weightKg, heightCm, ageYears, sex, activity, goal } = input;
  const sexOffset = sex === 'male' ? 5 : sex === 'female' ? -161 : -78;
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * ageYears + sexOffset;
  const tdee = bmr * ACTIVITY_MULT[activity];
  const calories = Math.max(1200, Math.round((tdee + GOAL_OFFSET[goal]) / 10) * 10);

  const protein_g = Math.max(50, Math.round(weightKg * 1.8));
  const fat_g = Math.max(30, Math.round((calories * 0.25) / 9));
  const remainingCal = Math.max(0, calories - protein_g * 4 - fat_g * 9);
  const carbs_g = Math.round(remainingCal / 4);
  const water_ml = Math.min(5000, Math.max(2000, Math.round((weightKg * 35) / 250) * 250));

  return { calories, protein_g, carbs_g, fat_g, water_ml };
}

export function computeAgeYears(dob: string | null | undefined): number {
  if (!dob) return 26;
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return 26;
  const diff = Date.now() - parsed.getTime();
  const age = Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
  return Math.min(90, Math.max(14, age));
}

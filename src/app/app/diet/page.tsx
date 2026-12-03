'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth, useDbVersion } from '@/hooks/use-gymos';
import { getDiaryDay } from '@/lib/api';
import { todayISTString } from '@/lib/format';
import { MemberHomeSkeleton } from '@/components/shared/Skeletons';
import { DietClient } from '@/components/member-app/DietClient';
import type { DietTarget, FoodItem, MealLog, WaterLog } from '@/types/domain';

function DietContent() {
  const sp = useSearchParams();
  const { hydrated, ctx } = useAuth();
  const dbVersion = useDbVersion();

  const dateParam = sp.get('date');
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : todayISTString();

  const [bundle, setBundle] = useState<{
    meals: MealLog[];
    water: WaterLog;
    target: DietTarget;
    weeklyCalories: Array<{ date: string; calories: number }>;
    foods: FoodItem[];
    profileSummary: {
      dob: string | null;
      gender: 'male' | 'female' | 'other' | null;
      height_cm: number | null;
      weight_kg: number | null;
    };
  } | null>(null);

  useEffect(() => {
    if (!hydrated || !ctx.user) return;
    let active = true;
    getDiaryDay(date)
      .then((res) => {
        if (active) setBundle(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hydrated, ctx.user?.id, date, dbVersion, ctx.user]);

  if (!hydrated || !bundle) return <MemberHomeSkeleton />;

  return (
    <DietClient
      date={date}
      meals={bundle.meals}
      water={bundle.water}
      target={bundle.target}
      weeklyCalories={bundle.weeklyCalories}
      initialFoods={bundle.foods}
      profileSummary={bundle.profileSummary}
    />
  );
}

export default function DietPage() {
  return (
    <Suspense fallback={<MemberHomeSkeleton />}>
      <DietContent />
    </Suspense>
  );
}

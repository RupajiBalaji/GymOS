'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Droplets,
  Target,
  Search,
  Undo2,
  Calculator,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { addDays, format, subDays } from 'date-fns';
import { toast } from 'sonner';
import type { DietTarget, FoodItem, MealLog, MealType, WaterLog } from '@/types/database';
import {
  addMealLog,
  createCustomFood,
  deleteMealLog,
  updateDietTargets,
  updateWaterLog,
} from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { formatDateIST, toISTDate, todayISTString } from '@/lib/format';
import { Ring } from '@/components/shared/Ring';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  computeAgeYears,
  estimateMifflinStJeor,
  type ActivityLevel,
  type WeightGoal,
} from '@/lib/nutrition';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const MEAL_SECTIONS: Array<{ key: MealType; label: string }> = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snacks' },
];

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface ProfileSummary {
  dob: string | null;
  gender: 'male' | 'female' | 'other' | null;
  height_cm: number | null;
  weight_kg: number | null;
}

export function DietClient({
  date,
  meals,
  water,
  target,
  weeklyCalories,
  initialFoods,
  profileSummary,
}: {
  date: string;
  meals: MealLog[];
  water: WaterLog;
  target: DietTarget;
  weeklyCalories: Array<{ date: string; calories: number }>;
  initialFoods: FoodItem[];
  profileSummary: ProfileSummary;
}) {
  const router = useRouter();
  const [waterMl, setWaterMl] = useState(water.ml);
  const [addMealType, setAddMealType] = useState<MealType | null>(null);
  const [targetsOpen, setTargetsOpen] = useState(false);

  // Add food state
  const [foods, setFoods] = useState<FoodItem[]>(initialFoods);
  const [foodQuery, setFoodQuery] = useState('');
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [qty, setQty] = useState('1');

  // Quick add
  const [qName, setQName] = useState('');
  const [qCal, setQCal] = useState('');
  const [qProt, setQProt] = useState('0');
  const [qCarbs, setQCarbs] = useState('0');
  const [qFat, setQFat] = useState('0');

  // Custom food
  const [cName, setCName] = useState('');
  const [cServing, setCServing] = useState('1 serving');
  const [cCal, setCCal] = useState('');
  const [cProt, setCProt] = useState('0');
  const [cCarbs, setCCarbs] = useState('0');
  const [cFat, setCFat] = useState('0');

  // Targets state
  const [tCal, setTCal] = useState(String(target.calories));
  const [tProt, setTProt] = useState(String(target.protein_g));
  const [tCarbs, setTCarbs] = useState(String(target.carbs_g));
  const [tFat, setTFat] = useState(String(target.fat_g));
  const [tWater, setTWater] = useState(String(target.water_ml));
  const [estOpen, setEstOpen] = useState(false);
  const [estWeight, setEstWeight] = useState(String(profileSummary.weight_kg ?? 70));
  const [estHeight, setEstHeight] = useState(String(profileSummary.height_cm ?? 170));
  const [estAge, setEstAge] = useState(String(computeAgeYears(profileSummary.dob)));
  const [estSex, setEstSex] = useState<'male' | 'female' | 'other'>(profileSummary.gender ?? 'male');
  const [estActivity, setEstActivity] = useState<ActivityLevel>('moderate');
  const [estGoal, setEstGoal] = useState<WeightGoal>('maintain');
  const [saving, setSaving] = useState(false);

  const handleApplyEstimate = () => {
    const res = estimateMifflinStJeor({
      weightKg: Math.max(30, Number(estWeight) || 70),
      heightCm: Math.max(100, Number(estHeight) || 170),
      ageYears: Math.max(14, Number(estAge) || 26),
      sex: estSex,
      activity: estActivity,
      goal: estGoal,
    });
    setTCal(String(res.calories));
    setTProt(String(res.protein_g));
    setTCarbs(String(res.carbs_g));
    setTFat(String(res.fat_g));
    setTWater(String(res.water_ml));
    toast.success('Estimated targets applied (not medical advice)');
  };

  const totalCal = Math.round(meals.reduce((s, m) => s + Number(m.calories), 0));
  const totalP = Math.round(meals.reduce((s, m) => s + Number(m.protein_g), 0));
  const totalC = Math.round(meals.reduce((s, m) => s + Number(m.carbs_g), 0));
  const totalF = Math.round(meals.reduce((s, m) => s + Number(m.fat_g), 0));

  const goDay = (offset: number) => {
    const d = toISTDate(date);
    const next = offset > 0 ? addDays(d, offset) : subDays(d, Math.abs(offset));
    router.push(`/app/diet?date=${format(next, 'yyyy-MM-dd')}`);
  };

  const handleWaterDelta = async (delta: number) => {
    const nextMl = Math.max(0, waterMl + delta);
    setWaterMl(nextMl);
    try {
      await updateWaterLog(date, nextMl);
    } catch (err) {
      toast.error(toUserMessage(err));
      setWaterMl(waterMl);
    }
  };

  const handleDeleteMeal = async (id: string) => {
    try {
      await deleteMealLog(id);
      toast.success('Meal removed');
    } catch (err) {
      toast.error(toUserMessage(err));
    }
  };

  const handleAddCatalogFood = async () => {
    if (!addMealType || !selectedFood) return;
    const qNum = Math.max(0.25, Number(qty) || 1);
    setSaving(true);
    try {
      await addMealLog({
        logged_on: date,
        meal_type: addMealType,
        food_item_id: selectedFood.id,
        name: selectedFood.name,
        qty: qNum,
        calories: Math.round(selectedFood.calories * qNum * 10) / 10,
        protein_g: Math.round(selectedFood.protein_g * qNum * 10) / 10,
        carbs_g: Math.round(selectedFood.carbs_g * qNum * 10) / 10,
        fat_g: Math.round(selectedFood.fat_g * qNum * 10) / 10,
      });
      toast.success(`Added ${selectedFood.name}`);
      setAddMealType(null);
      setSelectedFood(null);
      setQty('1');
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addMealType) return;
    setSaving(true);
    try {
      await addMealLog({
        logged_on: date,
        meal_type: addMealType,
        name: qName,
        qty: 1,
        calories: Number(qCal) || 0,
        protein_g: Number(qProt) || 0,
        carbs_g: Number(qCarbs) || 0,
        fat_g: Number(qFat) || 0,
      });
      toast.success(`Added ${qName}`);
      setAddMealType(null);
      setQName('');
      setQCal('');
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCustomFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addMealType) return;
    setSaving(true);
    try {
      const newFood = await createCustomFood({
        name: cName,
        serving_desc: cServing,
        calories: Number(cCal) || 0,
        protein_g: Number(cProt) || 0,
        carbs_g: Number(cCarbs) || 0,
        fat_g: Number(cFat) || 0,
      });
      setFoods((prev) => [newFood, ...prev]);
      await addMealLog({
        logged_on: date,
        meal_type: addMealType,
        food_item_id: newFood.id,
        name: newFood.name,
        qty: 1,
        calories: newFood.calories,
        protein_g: newFood.protein_g,
        carbs_g: newFood.carbs_g,
        fat_g: newFood.fat_g,
      });
      toast.success(`Created & added ${cName}`);
      setAddMealType(null);
      setCName('');
      setCCal('');
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateDietTargets({
        calories: Number(tCal),
        protein_g: Number(tProt),
        carbs_g: Number(tCarbs),
        fat_g: Number(tFat),
        water_ml: Number(tWater),
      });
      toast.success('Targets updated');
      setTargetsOpen(false);
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const filteredFoods = foods.filter((f) =>
    f.name.toLowerCase().includes(foodQuery.trim().toLowerCase()),
  );

  const isToday = date === todayISTString();

  return (
    <div className="space-y-4">
      {/* Date Navigator */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => goDay(-1)} aria-label="Previous day">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="font-display text-lg font-bold tracking-wide">
            {isToday ? 'Today' : formatDateIST(date, 'EEE, d MMM')}
          </span>
          <Button variant="ghost" size="icon" onClick={() => goDay(1)} aria-label="Next day">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <Button variant="outline" size="sm" onClick={() => setTargetsOpen(true)}>
          <Target className="h-3.5 w-3.5" />
          Targets
        </Button>
      </div>

      {/* Calories & Macros Summary */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between gap-4">
            <Ring
              progress={target.calories > 0 ? totalCal / target.calories : 0}
              size={84}
              strokeWidth={7}
              label={totalCal}
              sublabel={`/ ${target.calories}`}
            />
            <div className="flex-1 space-y-2.5">
              {[
                { label: 'Protein', val: totalP, max: target.protein_g, color: 'bg-accent' },
                { label: 'Carbs', val: totalC, max: target.carbs_g, color: 'bg-info' },
                { label: 'Fat', val: totalF, max: target.fat_g, color: 'bg-ember' },
              ].map((m) => (
                <div key={m.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">{m.label}</span>
                    <span className="font-mono font-semibold text-text">
                      {m.val} / {m.max}g
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                    <div
                      className={`h-full rounded-full ${m.color}`}
                      style={{ width: `${Math.min(100, (m.val / Math.max(1, m.max)) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Water Card */}
      <Card>
        <CardContent className="flex items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-info-soft text-info">
              <Droplets className="h-5 w-5" />
            </div>
            <div>
              <p className="font-mono text-base sm:text-lg font-bold text-text tabular-nums whitespace-nowrap">
                {waterMl}{' '}
                <span className="text-xs font-normal text-muted">/ {target.water_ml} ml</span>
              </p>
              <p className="text-xs text-muted">Water intake</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => handleWaterDelta(-250)}
              aria-label="Undo 250 ml"
            >
              <Undo2 className="h-4 w-4" />
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => handleWaterDelta(250)}>
              +250
            </Button>
            <Button type="button" size="sm" onClick={() => handleWaterDelta(500)}>
              +500
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Meal Sections */}
      {MEAL_SECTIONS.map((sec) => {
        const items = meals.filter((m) => m.meal_type === sec.key);
        const secCal = Math.round(items.reduce((s, m) => s + Number(m.calories), 0));
        return (
          <Card key={sec.key}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-base">{sec.label}</CardTitle>
                <p className="font-mono text-xs text-muted">{secCal} kcal</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setAddMealType(sec.key);
                  setSelectedFood(null);
                  setFoodQuery('');
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </CardHeader>
            {items.length > 0 && (
              <CardContent className="pt-0 divide-y divide-border">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-text">
                        {item.name}{' '}
                        <span className="font-mono text-xs text-muted">×{item.qty}</span>
                      </p>
                      <p className="font-mono text-[11px] text-muted">
                        P {Math.round(item.protein_g * 10) / 10}g · C{' '}
                        {Math.round(item.carbs_g * 10) / 10}g · F{' '}
                        {Math.round(item.fat_g * 10) / 10}g
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs font-semibold text-text">
                        {Math.round(item.calories)} kcal
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteMeal(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="rounded p-1 text-muted hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </CardContent>
            )}
          </Card>
        );
      })}

      {/* Weekly Calories Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">7-Day Calories</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-44 w-full" aria-label="Weekly calorie intake bar chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={weeklyCalories.map((d) => ({
                  ...d,
                  label: formatDateIST(d.date, 'EEE'),
                }))}
              >
                <XAxis dataKey="label" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis hide />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine y={target.calories} stroke="var(--ember)" strokeDasharray="3 3" />
                <Bar dataKey="calories" fill="var(--accent)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <p className="text-center text-[11px] text-muted">
        Nutrition values &amp; targets are approximate estimates for personal tracking, not medical advice.
      </p>

      {/* Add Food Dialog */}
      <Dialog open={!!addMealType} onOpenChange={(o) => !o && setAddMealType(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="capitalize">Add to {addMealType}</DialogTitle>
          </DialogHeader>

          <Tabs defaultValue="search">
            <TabsList className="w-full grid grid-cols-3">
              <TabsTrigger value="search">Catalog</TabsTrigger>
              <TabsTrigger value="quick">Quick Add</TabsTrigger>
              <TabsTrigger value="custom">New Food</TabsTrigger>
            </TabsList>

            <TabsContent value="search" className="space-y-3">
              {selectedFood ? (
                <div className="space-y-4">
                  <div className="rounded-[10px] border border-border bg-surface-2 p-3">
                    <p className="font-semibold text-text">{selectedFood.name}</p>
                    <p className="text-xs text-muted">{selectedFood.serving_desc}</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="food-qty">Servings</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        id="food-qty"
                        type="number"
                        step="0.5"
                        min="0.5"
                        value={qty}
                        onChange={(e) => setQty(e.target.value)}
                      />
                      {['0.5', '1', '1.5', '2'].map((preset) => (
                        <Button
                          key={preset}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setQty(preset)}
                        >
                          {preset}×
                        </Button>
                      ))}
                    </div>
                  </div>
                  <p className="font-mono text-xs text-accent">
                    {Math.round(selectedFood.calories * (Number(qty) || 1))} kcal · P{' '}
                    {Math.round(selectedFood.protein_g * (Number(qty) || 1))}g · C{' '}
                    {Math.round(selectedFood.carbs_g * (Number(qty) || 1))}g · F{' '}
                    {Math.round(selectedFood.fat_g * (Number(qty) || 1))}g
                  </p>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setSelectedFood(null)}>
                      Back
                    </Button>
                    <Button disabled={saving} onClick={handleAddCatalogFood}>
                      {saving ? 'Adding…' : 'Add Meal'}
                    </Button>
                  </DialogFooter>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                    <Input
                      value={foodQuery}
                      onChange={(e) => setFoodQuery(e.target.value)}
                      placeholder="Search roti, paneer, chicken, dal…"
                      className="pl-9"
                    />
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-border rounded-[10px] border border-border">
                    {filteredFoods.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setSelectedFood(f);
                          setQty('1');
                        }}
                        className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-surface-2 cursor-pointer"
                      >
                        <div>
                          <p className="font-medium text-text">{f.name}</p>
                          <p className="text-xs text-muted">{f.serving_desc}</p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-accent">
                          {f.calories} kcal
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </TabsContent>

            <TabsContent value="quick">
              <form onSubmit={handleQuickAdd} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="q-name">Name *</Label>
                  <Input id="q-name" required value={qName} onChange={(e) => setQName(e.target.value)} placeholder="Protein shake" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="q-cal">Calories *</Label>
                    <Input id="q-cal" type="number" required min={0} value={qCal} onChange={(e) => setQCal(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="q-p">Protein (g)</Label>
                    <Input id="q-p" type="number" min={0} value={qProt} onChange={(e) => setQProt(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="q-c">Carbs (g)</Label>
                    <Input id="q-c" type="number" min={0} value={qCarbs} onChange={(e) => setQCarbs(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="q-f">Fat (g)</Label>
                    <Input id="q-f" type="number" min={0} value={qFat} onChange={(e) => setQFat(e.target.value)} />
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={saving}>
                  {saving ? 'Adding…' : 'Quick Add'}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="custom">
              <form onSubmit={handleCreateCustomFood} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="c-name">Food Name *</Label>
                    <Input id="c-name" required value={cName} onChange={(e) => setCName(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="c-serv">Serving</Label>
                    <Input id="c-serv" required value={cServing} onChange={(e) => setCServing(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="c-cal">Calories *</Label>
                    <Input id="c-cal" type="number" required min={0} value={cCal} onChange={(e) => setCCal(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="c-p">Protein (g)</Label>
                    <Input id="c-p" type="number" min={0} value={cProt} onChange={(e) => setCProt(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="c-c">Carbs (g)</Label>
                    <Input id="c-c" type="number" min={0} value={cCarbs} onChange={(e) => setCCarbs(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="c-f">Fat (g)</Label>
                    <Input id="c-f" type="number" min={0} value={cFat} onChange={(e) => setCFat(e.target.value)} />
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={saving}>
                  {saving ? 'Creating…' : 'Save & Log Food'}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* Targets Dialog */}
      <Dialog open={targetsOpen} onOpenChange={setTargetsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Daily Targets</DialogTitle>
          </DialogHeader>

          <div className="rounded-[10px] border border-border bg-surface-2 p-3">
            <button
              type="button"
              onClick={() => setEstOpen((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold text-accent cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Calculator className="h-3.5 w-3.5" />
                Estimate from my profile (Mifflin-St Jeor)
              </span>
              <span>{estOpen ? 'Hide' : 'Open'}</span>
            </button>

            {estOpen && (
              <div className="mt-3 space-y-2.5 border-t border-border pt-3">
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="est-w">Weight (kg)</Label>
                    <Input id="est-w" type="number" value={estWeight} onChange={(e) => setEstWeight(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="est-h">Height (cm)</Label>
                    <Input id="est-h" type="number" value={estHeight} onChange={(e) => setEstHeight(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="est-a">Age</Label>
                    <Input id="est-a" type="number" value={estAge} onChange={(e) => setEstAge(e.target.value)} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Select value={estSex} onValueChange={(v) => setEstSex(v as typeof estSex)}>
                    <SelectTrigger aria-label="Sex">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={estActivity} onValueChange={(v) => setEstActivity(v as ActivityLevel)}>
                    <SelectTrigger aria-label="Activity level">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sedentary">Sedentary</SelectItem>
                      <SelectItem value="light">Light</SelectItem>
                      <SelectItem value="moderate">Moderate</SelectItem>
                      <SelectItem value="active">Very Active</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={estGoal} onValueChange={(v) => setEstGoal(v as WeightGoal)}>
                    <SelectTrigger aria-label="Goal">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="lose">Fat Loss</SelectItem>
                      <SelectItem value="maintain">Maintain</SelectItem>
                      <SelectItem value="gain">Muscle Gain</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-muted">
                    General estimate only — not medical advice.
                  </p>
                  <Button type="button" size="sm" variant="outline" onClick={handleApplyEstimate}>
                    Apply Estimate
                  </Button>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleSaveTargets} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="t-cal">Calories (kcal)</Label>
                <Input id="t-cal" type="number" required value={tCal} onChange={(e) => setTCal(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="t-water">Water (ml)</Label>
                <Input id="t-water" type="number" required value={tWater} onChange={(e) => setTWater(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="t-p">Protein (g)</Label>
                <Input id="t-p" type="number" required value={tProt} onChange={(e) => setTProt(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="t-c">Carbs (g)</Label>
                <Input id="t-c" type="number" required value={tCarbs} onChange={(e) => setTCarbs(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="t-f">Fat (g)</Label>
                <Input id="t-f" type="number" required value={tFat} onChange={(e) => setTFat(e.target.value)} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTargetsOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save Targets'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

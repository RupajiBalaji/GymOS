-- =====================================================================
-- GymOS | 0002_seed_catalog.sql  : global exercise + Indian food catalog
-- Nutrition values are approximate (typical serving). Safe to re-run.
-- =====================================================================
insert into public.exercises(name, muscle_group, is_global) values
 ('Barbell Bench Press','Chest',true),('Incline Dumbbell Press','Chest',true),('Push-up','Chest',true),
 ('Cable Fly','Chest',true),('Chest Dip','Chest',true),('Pec Deck','Chest',true),
 ('Deadlift','Back',true),('Pull-up','Back',true),('Lat Pulldown','Back',true),
 ('Barbell Row','Back',true),('Seated Cable Row','Back',true),('Single-arm Dumbbell Row','Back',true),
 ('Back Squat','Legs',true),('Leg Press','Legs',true),('Romanian Deadlift','Legs',true),
 ('Walking Lunge','Legs',true),('Leg Extension','Legs',true),('Leg Curl','Legs',true),('Calf Raise','Legs',true),
 ('Overhead Press','Shoulders',true),('Lateral Raise','Shoulders',true),('Front Raise','Shoulders',true),
 ('Rear Delt Fly','Shoulders',true),('Arnold Press','Shoulders',true),('Shrug','Shoulders',true),
 ('Barbell Curl','Arms',true),('Hammer Curl','Arms',true),('Preacher Curl','Arms',true),
 ('Triceps Pushdown','Arms',true),('Skull Crusher','Arms',true),('Overhead Triceps Extension','Arms',true),
 ('Plank','Core',true),('Crunch','Core',true),('Hanging Leg Raise','Core',true),('Russian Twist','Core',true),
 ('Treadmill Run','Cardio',true),('Cycling','Cardio',true),('Rowing Machine','Cardio',true),('Skipping Rope','Cardio',true)
on conflict do nothing;

insert into public.food_items(name, serving_desc, calories, protein_g, carbs_g, fat_g, is_global) values
 ('Roti / Chapati','1 medium',104,3.0,18.0,3.0,true),
 ('Steamed rice','1 cup (160 g)',205,4.2,45.0,0.4,true),
 ('Dal (cooked)','1 katori (150 ml)',120,7.0,18.0,2.0,true),
 ('Rajma curry','1 katori (150 ml)',170,8.0,25.0,4.0,true),
 ('Chole curry','1 katori (150 ml)',200,9.0,28.0,6.0,true),
 ('Paneer','100 g',265,18.0,1.2,20.0,true),
 ('Egg, boiled','1 large',78,6.3,0.6,5.3,true),
 ('Egg white, boiled','1 large',17,3.6,0.2,0.1,true),
 ('Chicken breast, cooked','100 g',165,31.0,0.0,3.6,true),
 ('Chicken curry','1 katori (150 g)',220,18.0,6.0,14.0,true),
 ('Chicken biryani','1 plate (300 g)',490,22.0,60.0,18.0,true),
 ('Fish curry','1 katori (150 g)',190,20.0,5.0,10.0,true),
 ('Idli','1 piece',58,2.0,12.0,0.4,true),
 ('Plain dosa','1 piece',135,3.7,21.0,4.0,true),
 ('Sambar','1 katori (150 ml)',90,4.0,14.0,2.0,true),
 ('Upma','1 cup',190,4.5,30.0,6.0,true),
 ('Poha','1 cup',180,3.5,34.0,4.0,true),
 ('Oats, dry','40 g',150,5.0,27.0,2.6,true),
 ('Milk, toned','1 glass (250 ml)',150,8.0,12.0,8.0,true),
 ('Curd / Dahi','1 cup (150 g)',90,5.0,7.0,5.0,true),
 ('Buttermilk','1 glass (250 ml)',40,2.0,5.0,1.0,true),
 ('Whey protein','1 scoop (30 g)',120,24.0,3.0,1.5,true),
 ('Peanut butter','1 tbsp',94,4.0,3.0,8.0,true),
 ('Almonds','10 pieces',70,2.5,2.5,6.0,true),
 ('Banana','1 medium',105,1.3,27.0,0.4,true),
 ('Apple','1 medium',95,0.5,25.0,0.3,true),
 ('Brown bread','1 slice',70,3.0,12.0,1.0,true),
 ('Sprouts salad','1 cup',110,8.0,18.0,1.0,true),
 ('Sweet potato, boiled','100 g',90,2.0,21.0,0.1,true),
 ('Cooking oil / ghee','1 tsp',40,0.0,0.0,4.5,true)
on conflict do nothing;

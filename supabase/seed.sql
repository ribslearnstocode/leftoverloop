-- ════════════════════════════════════════════════════════════════════════════
-- LeftoverLoop – DEMO data for development only.
-- Every row is flagged is_demo = true: the website shows a "Demo" badge on it
-- and impact statistics ignore it.
--
-- Remove all demo data at any time with:
--   delete from public.collection_records where is_demo;
--   delete from public.food_listings where is_demo;
--   delete from public.outlets where is_demo;
-- ════════════════════════════════════════════════════════════════════════════

insert into public.outlets (name, outlet_type, campus_location, description, is_demo) values
  ('[Demo] Main Mess',        'mess',   'Mess Block, Ground Floor',       'Central dining hall',        true),
  ('[Demo] Campus Café',      'cafe',   'Academic Block, Atrium',         'Coffee, sandwiches & bakes', true),
  ('[Demo] Night Canteen',    'outlet', 'Residence Hall Courtyard',       'Late-night snacks',          true),
  ('[Demo] Society Workshop', 'event',  'Auditorium Foyer',               'Catering from a campus event', true)
on conflict (name) do nothing;

insert into public.food_listings
  (name, description, category, outlet_id, campus_location, collection_instructions,
   initial_quantity, quantity_available, quantity_unit, weight_per_unit_kg,
   availability_type, price, available_from, collection_deadline, prepared_at,
   allergens, storage_instructions, is_demo)
select v.name, v.description, v.category, o.id, v.loc, v.instr,
       v.init_q, v.q, v.unit, v.w, v.atype, v.price,
       now() - interval '30 minutes', now() + v.deadline, now() - interval '2 hours',
       v.allergens, v.storage, true
  from (values
    ('[Demo] Veg Pulao & Raita', 'Fragrant vegetable pulao with cumin raita, freshly made for lunch service.',
     'meals', '[Demo] Main Mess', 'Mess Block – Counter 3', 'Bring your own container. Ask for the LeftoverLoop tray at Counter 3.',
     40, 28, 'portions', 0.35, 'free', null::numeric, interval '90 minutes', 'Dairy (raita)', 'Eat within 2 hours or refrigerate.'),
    ('[Demo] Butter Croissants', 'Flaky croissants baked this morning.',
     'bakery', '[Demo] Campus Café', 'Academic Block Atrium – Café counter', 'Show this listing at the counter. Max 2 per person.',
     24, 5, 'pieces', 0.07, 'discounted', 20, interval '3 hours', 'Gluten, dairy, egg', 'Best eaten today.'),
    ('[Demo] Paneer Wraps', 'Grilled paneer wraps with mint chutney.',
     'snacks', '[Demo] Night Canteen', 'Residence Hall Courtyard – Night Canteen window', 'Collect from the side window after 9 pm.',
     15, 12, 'pieces', 0.2, 'discounted', 35, interval '5 hours', 'Gluten, dairy', 'Keep refrigerated if not eaten within 1 hour.'),
    ('[Demo] Fruit Bowls', 'Seasonal cut-fruit bowls left over from a society workshop.',
     'fruits', '[Demo] Society Workshop', 'Auditorium Foyer – Left table', 'Volunteers at the foyer will hand these out.',
     30, 30, 'boxes', 0.25, 'free', null::numeric, interval '45 minutes', null, 'Keep chilled.')
  ) as v(name, description, category, outlet, loc, instr, init_q, q, unit, w, atype, price, deadline, allergens, storage)
  join public.outlets o on o.name = v.outlet
 where not exists (select 1 from public.food_listings f where f.name = v.name and f.is_demo);

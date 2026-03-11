-- ============================================================
-- Q4 Studio Optimization Punch List — Supabase Schema
-- ============================================================

-- Tables
create table public.items (
  id integer primary key,
  mandate_id text not null,
  leads text[] not null default '{}',
  focus_area text not null default '',
  project text not null default '',
  action text not null default '',
  status text not null default '',
  date text,
  notes text not null default '',
  next_steps text not null default '',
  position integer not null default 0,
  updated_by_email text,
  updated_by_name text,
  updated_at timestamptz not null default now()
);

create table public.activity_log (
  id bigint primary key generated always as identity,
  item_id integer references public.items(id) on delete cascade,
  user_email text not null,
  user_name text,
  field text not null,
  old_value text,
  new_value text,
  created_at timestamptz not null default now()
);

-- ── Row Level Security ──────────────────────────────────────
alter table public.items enable row level security;
alter table public.activity_log enable row level security;

create policy "authenticated read items"
  on public.items for select
  using (auth.role() = 'authenticated');

create policy "authenticated update items"
  on public.items for update
  using (auth.role() = 'authenticated');

create policy "authenticated read activity"
  on public.activity_log for select
  using (auth.role() = 'authenticated');

create policy "authenticated insert activity"
  on public.activity_log for insert
  with check (auth.role() = 'authenticated');

-- ── Realtime ────────────────────────────────────────────────
alter publication supabase_realtime add table public.items;
alter publication supabase_realtime add table public.activity_log;

-- ============================================================
-- Seed Data — 48 items
-- ============================================================

-- ── Mandate 01: Broaden BD efforts ──────────────────────────
insert into public.items
  (id, mandate_id, leads, focus_area, project, action, status, date, notes, next_steps, position)
values
  (
    1, '01',
    ARRAY['Mirek Nisenbaum','Adriana Ciravegna'],
    'BD: Upsell', 'LLM Offering',
    'Transition ownership of product packaging from project leads to BD',
    'Complete', '2026-03-09', '', '', 1
  ),
  (
    2, '01',
    ARRAY['Jake Post','Geoff Cook'],
    'BD: Upsell', 'LLM Offering',
    'BD to formalize product offer',
    'Not started', '2026-03-11',
    'BD to review docs and formalize offer',
    'Follow up meeting later this week [BD team to make a plan w/ Caroline as PM and articulate timeline/deadline]',
    2
  ),
  (
    3, '01',
    ARRAY['Mirek Nisenbaum','Adriana Ciravegna'],
    'BD: Upsell', 'LLM Offering',
    'Anonymize report for case study/client share purposes',
    'Complete', '2026-03-11', '', '', 3
  ),
  (
    4, '01',
    ARRAY['Mirek Nisenbaum'],
    'BD: Outreach', 'Digital TIB',
    'Remobilize updates, complete by 10/13',
    'In progress', null, '', '', 4
  ),
  (
    5, '01',
    ARRAY['Min Lew'],
    'BD: Upsell', 'LLM Offering',
    'ML to prepare questions for LLM, prep interview for strategy tool',
    'In progress', '2026-03-17',
    '',
    'ML to follow up',
    5
  ),
  (
    6, '01',
    ARRAY['Geoff Cook'],
    'BD: Ops', 'Pantzer',
    'Decide next steps, confirm whether NYC takes, define timeline',
    'In progress', null,
    'GVA originally as lead, completed corporate ID. NYC to pick up second half of job: brand ID for properties (The Point), website for Panzer the firm',
    'GC+HL+JP to follow up on timing/team/planning',
    6
  ),
  (
    7, '01',
    ARRAY['Geoff Cook','Jake Post'],
    'BD: Ops', 'WSA',
    'Brand Arch pitch/POV effort: determine plan and brief',
    'In progress', null,
    'Submitted revised proposal. KANAL Case Study. Brand Arch Pitch — net new thoughts on how we address in the project',
    '',
    7
  ),
  (
    8, '01',
    ARRAY['Mirek Nisenbaum','Adriana Ciravegna','Jeffrey Waldman'],
    'BD: Upsell', 'The Shade Store',
    'Digi scope',
    'In progress', null, '', '', 8
  ),
  (
    9, '01',
    ARRAY['Mirek Nisenbaum'],
    'BD: Upsell', 'Once Held',
    'Dev scope',
    'In progress', null,
    'Meeting w/ founder today to advance convo',
    '',
    9
  ),
  (
    10, '01',
    ARRAY['Mirek Nisenbaum'],
    'BD: Upsell', 'Murray''s',
    'AI Search Enhancement',
    'In progress', null,
    'Started discussion, client interested but some concerns (ongoing conversation)',
    '',
    10
  ),
  (
    11, '01',
    ARRAY['Mirek Nisenbaum'],
    'BD: Upsell', 'Fitz',
    'Perception research as addition to brand strategy',
    'In progress', null,
    'Good first meeting, very early stage but in progress',
    '',
    11
  ),
  (
    12, '01',
    ARRAY['Geoff Cook'],
    'BD: Outreach', 'Sweetgreen',
    '',
    '', null, '', '', 12
  );

-- ── Mandate 02: Optimize resources ──────────────────────────
insert into public.items
  (id, mandate_id, leads, focus_area, project, action, status, date, notes, next_steps, position)
values
  (
    13, '02',
    ARRAY['Ross Gendels'],
    'Project Ops: Resourcing', 'Kagoshima / Hotta',
    'Mobilize parallel strategy + visual process',
    'In progress', '2026-03-09', '', '', 1
  ),
  (
    14, '02',
    ARRAY['Ross Gendels'],
    'Project Ops: Resourcing', 'Kagoshima / Hotta',
    'Agree internal timeline',
    'Stalled', '2026-03-09',
    'Interviews delayed, strategy stalled',
    'To circulate and validate (RG to chase w/ TV). RISK: client delay — flag internal issue and possible delay indications. RG: request TV to organize meeting w ML+GC; understand resourcing implications',
    2
  ),
  (
    15, '02',
    ARRAY['Jake Post'],
    'Project Ops: Margin', 'Kagoshima / Hotta',
    'Establish and agree target margin',
    'Stalled', null,
    '',
    'JP to organize mtg w ML to align',
    3
  ),
  (
    16, '02',
    ARRAY['Carlos Bocai'],
    'Project Ops: Resourcing', 'SPIRIT',
    'Establish timeline and key deadlines',
    'In progress', null,
    'Monday mtg to plan for tasting+post-tasting. Brainstorm pres next week + 2 weeks of work. WT as primary, JiP when available',
    'CB to remain aware of Kagoshima fluctuations',
    4
  ),
  (
    17, '02',
    ARRAY['Carlos Bocai'],
    'Project Ops: Resourcing', 'SPIRIT',
    'Agree resourcing plan',
    'Complete', null, '', '', 5
  ),
  (
    18, '02',
    ARRAY['Ross Gendels'],
    'Project Ops: Resourcing', 'HiHi Case',
    'Identify motion person',
    'Not started', '2026-03-11',
    'Need to regroup on creative before identified',
    '',
    6
  ),
  (
    19, '02',
    ARRAY['Ross Gendels'],
    'Project Ops: Resourcing', 'HiHi Case',
    'Establish internal timeline/deadline',
    'In progress', '2026-03-11',
    'Plan needed internally. Realign internally on brief. Decide what design we use',
    '3/16 regroup — RG to work w VV on clear agenda; extend as possible',
    7
  ),
  (
    20, '02',
    ARRAY['Jeffrey Waldman'],
    'Project Ops: Resourcing', 'Shade Store',
    'Condense timeline with added resources (Nicolo) + client deadlines',
    'In progress', null,
    'Successfully accelerated timeline!',
    'JW to share reflections on how the process is going w all 3 disciplines',
    8
  ),
  (
    21, '02',
    ARRAY['Jeffrey Waldman'],
    'Project Ops: Margin', 'MFA Merch',
    'Cut days from concept work; free internal WT time before pres',
    'In progress', null,
    'Tight schedule MFA couldn''t work within, but set strict internal deadline',
    '',
    9
  ),
  (
    22, '02',
    ARRAY['Jake Post','Harry Laverty'],
    'Project Ops: Margin', 'ALL',
    'Establish regular margin monitoring and reporting protocol',
    'Not started', null,
    '',
    'HL+JP to regroup and follow up with rec',
    10
  ),
  (
    23, '02',
    ARRAY['Mirek Nisenbaum','Jake Post'],
    'Project Ops: Margin', 'Once Held',
    'Establish and agree target margin',
    'Not started', null,
    '',
    'JP to organize meeting w MN to decide (then inform ML)',
    11
  ),
  (
    24, '02',
    ARRAY['Mirek Nisenbaum','Jake Post'],
    'Project Ops: Margin', 'Fitz',
    'Establish and agree target margin',
    'Not started', null,
    'On hold while contractual details are sorted',
    '',
    12
  ),
  (
    25, '02',
    ARRAY['Harry Laverty'],
    'Visibility', 'Flora',
    'Streamline comms process for launch post',
    'Complete', '2026-03-10', '', '', 13
  ),
  (
    26, '02',
    ARRAY['Harry Laverty','Ross Gendels'],
    'Project Ops: Resourcing', 'Flora',
    'Time box launch social post design time to 2 days',
    'In progress', '2026-03-10', '', '', 14
  ),
  (
    27, '02',
    ARRAY['Harry Laverty','Ross Gendels'],
    'Project Ops: Margin', 'Visa',
    'Mobilize guidelines and template phase early and in parallel',
    'Not started', null, '', '', 15
  ),
  (
    28, '02',
    ARRAY['Jake Post','Min Lew'],
    'Project Ops: Margin', 'Annual Budget',
    'Planning for next FY',
    'Not started', null, '', '', 16
  ),
  (
    29, '02',
    ARRAY['Ross Gendels'],
    'Project Ops: Resourcing', 'Global Pro Bono',
    'Mobilize and align team/plan',
    'In progress', '2026-03-11',
    'Sea Watch selected. Planning and resourcing needed next',
    'RG to follow up',
    17
  ),
  (
    30, '02',
    ARRAY['Ross Gendels'],
    'Project Ops: Resourcing', 'Global Exco Wkshp',
    'Mobilize and align team/plan',
    'Not started', null, '', '', 18
  );

-- ── Mandate 03: Proactive BD across the team ────────────────
insert into public.items
  (id, mandate_id, leads, focus_area, project, action, status, date, notes, next_steps, position)
values
  (
    31, '03',
    ARRAY['Mirek Nisenbaum','Geoff Cook'],
    'BD: Outreach', 'Apple Tool',
    'Complete POV pitch',
    'Complete', '2026-03-06',
    'Gen will come back',
    '',
    1
  ),
  (
    32, '03',
    ARRAY['Carlos Bocai'],
    'BD: Case Studies', 'DashPass Case',
    'Set condensed deadline for case completion',
    'In progress', null,
    'On track, aiming to wrap everything by Monday',
    'Confirm alignment w TB 3/11. Brief animator 3/12. GC to input BD POV async',
    2
  ),
  (
    33, '03',
    ARRAY['Jake Post','Carlos Bocai'],
    'BD: Case Studies', 'KANAL TIB',
    'Create brand architecture-specific slides for WSA and beyond',
    'In progress', null,
    'Aligning w Bruce on planning and next steps 3/11',
    'Need timeline w/ realities of planning',
    3
  ),
  (
    34, '03',
    ARRAY['Jake Post','Geoff Cook'],
    'BD: Case Studies', 'Big Tech',
    'Kick off / define brief for additional tech case studies',
    'Not started', null,
    'Coinbase, Microsoft, etc. Need Amazon work',
    'Jake Post to schedule KO and alignment',
    4
  ),
  (
    35, '03',
    ARRAY['Harry Laverty'],
    'BD: Upsell', 'Visa',
    'Activation upsell planning + strategizing mtg',
    'Complete', '2026-03-10',
    '',
    'Tap into GC as consultant',
    5
  ),
  (
    36, '03',
    ARRAY['Geoff Cook'],
    'BD: Case Studies', '—',
    'Define + plan ask-specific case study variations',
    '', null, '', '', 6
  ),
  (
    37, '03',
    ARRAY['Geoff Cook'],
    'BD: Outreach', 'Other Monarchs',
    'Client outreach and intros',
    'Stalled', '2026-03-11',
    'Struggling to take flight',
    'GC to stay on OM team (Fri 3/13 GC reaches out). Determine action plan if intros never come to settle the bill',
    7
  ),
  (
    38, '03',
    ARRAY['Geoff Cook'],
    'BD: Outreach', 'Keith Miller',
    'Next steps',
    'Stalled', null,
    'Friend of GC; his father just passed so currently on hold',
    '',
    8
  ),
  (
    39, '03',
    ARRAY['Geoff Cook','Jake Post'],
    'BD: Upsell', 'ALL',
    'Out-of-the-box ideas for clients',
    'Stalled', null,
    'Treat as opportunistic',
    'JP+GC to come back on next steps (i.e. whether coordinate meeting to brainstorm or reprioritize)',
    9
  ),
  (
    40, '03',
    ARRAY['Geoff Cook'],
    'BD: Upsell', 'MFA Campaign',
    'Client regroup and planning meeting',
    'Complete', null, '', '', 10
  ),
  (
    41, '03',
    ARRAY['Harry Laverty'],
    'BD: Upsell', 'MFA Campaign',
    'Define resourcing, timing, planning, etc based on client response',
    'Not started', null,
    '',
    'Internal regroup (GC, ML, MN, JW, HL) — HL to coordinate',
    11
  ),
  (
    42, '03',
    ARRAY['Geoff Cook'],
    'Visibility', 'Fashion & Beauty',
    'Rassi Conference pitch',
    'In progress', null,
    '',
    'GC to meet w/ BoF journalist',
    12
  ),
  (
    43, '03',
    ARRAY['Geoff Cook'],
    'Visibility', 'Korea',
    'HiHi Press push',
    'Stalled', null,
    'How to proceed w Hyundai',
    'GC to follow up on next steps (align w ML, confirm outlets, regroup w client); ML to get PR agency names in Korea and send',
    13
  ),
  (
    44, '03',
    ARRAY['Mirek Nisenbaum'],
    'Visibility', 'Digital',
    'Invited to present at futurespaces.com in June',
    'In progress', null, '', '', 14
  ),
  (
    45, '03',
    ARRAY['Geoff Cook'],
    'BD: Outreach', 'Fmr Clients',
    'Outreach to former clients (Apple, Amazon, etc.)',
    'In progress', null, '', '', 15
  ),
  (
    46, '03',
    ARRAY['Geoff Cook'],
    'BD: Outreach', 'Network',
    'Outreach to close network (i.e. Nike, etc.)',
    '', null, '', '', 16
  ),
  (
    47, '03',
    ARRAY['Harry Laverty'],
    'BD: Upsell', 'Visa',
    'Initiate and program stretched ideation sessions in SF',
    'In progress', '2026-03-10', '', '', 17
  ),
  (
    48, '03',
    ARRAY['Mirek Nisenbaum'],
    'Visibility', 'Digital',
    '2-3 base_tests coming up',
    'In progress', null, '', '', 18
  );

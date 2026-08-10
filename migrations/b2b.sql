-- ============================================================
-- مُمتثِل AI — migration حسابات الشركات + الإحالة + الاحتفاظ
-- شغّله في Supabase SQL Editor دفعة واحدة. إضافي فقط — لا drop/rename.
-- قبل التشغيل: صدّر نسخة CSV من جداول leads/businesses/reports.
-- ============================================================

-- ١) حسابات المكاتب
create table if not exists public.b2b_users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  office_name text not null,
  brand_name text not null,
  contact_name text,
  phone text,
  cr_number text,
  logo_path text,
  email_verified boolean default false,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- ٢) رموز التحقق (signup | new_device | reset) — مخزّنة مُجزّأة
create table if not exists public.b2b_verification_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.b2b_users(id) on delete cascade,
  code_hash text not null,
  purpose text not null,
  expires_at timestamptz not null,
  attempts int default 0,
  consumed_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists b2b_codes_user_idx on public.b2b_verification_codes (user_id, purpose);

-- ٣) الجلسات (كوكي httpOnly — التوكن مخزّن مُجزّأً)
create table if not exists public.b2b_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.b2b_users(id) on delete cascade,
  token_hash text not null,
  expires_at timestamptz not null,
  created_at timestamptz default now()
);
create index if not exists b2b_sessions_hash_idx on public.b2b_sessions (token_hash);

-- ٤) الأجهزة الموثوقة
create table if not exists public.b2b_trusted_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.b2b_users(id) on delete cascade,
  device_token_hash text not null,
  user_agent text,
  last_seen_at timestamptz default now(),
  created_at timestamptz default now()
);
create index if not exists b2b_devices_user_idx on public.b2b_trusted_devices (user_id);

-- ٥) الاشتراكات
create table if not exists public.b2b_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.b2b_users(id),
  package text not null,
  credits_total int not null,
  credits_used int default 0,
  price_paid numeric not null,
  moyasar_payment_id text unique,
  ref_code text,
  commission_amount numeric default 0,
  commission_status text default 'pending',
  commission_paid_at timestamptz,
  expires_reminder_sent boolean default false,
  starts_at date default current_date,
  expires_at date not null,
  is_active boolean default true,
  created_at timestamptz default now()
);
create index if not exists b2b_subs_user_idx on public.b2b_subscriptions (user_id, is_active);

-- ٦) سجل استهلاك الرصيد
create table if not exists public.b2b_usage (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.b2b_subscriptions(id),
  report_id uuid,
  facility_name text,
  created_at timestamptz default now()
);
create index if not exists b2b_usage_sub_idx on public.b2b_usage (subscription_id);

-- ٧) عمليات شراء مبدئية
create table if not exists public.b2b_checkouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.b2b_users(id),
  package text not null,
  amount numeric not null,
  status text default 'pending',
  moyasar_payment_id text,
  ref_code text,
  created_at timestamptz default now()
);

-- ٨) شركاء الإحالة
create table if not exists public.referral_partners (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  office_name text not null,
  contact_name text,
  phone text not null,
  commission_type text not null default 'fixed',
  commission_value numeric not null default 40,
  is_active boolean default true,
  notes text,
  created_at timestamptz default now()
);

-- ٩) سجل مهمة الاحتفاظ
create table if not exists public.retention_log (
  id uuid primary key default gen_random_uuid(),
  run_at timestamptz default now(),
  details jsonb
);

-- ١٠) ربط تقارير الشركات بأصحابها + عمولات الإحالة على تقارير الأفراد
alter table public.reports add column if not exists b2b_user_id uuid references public.b2b_users(id);
alter table public.reports add column if not exists ref_code text;
alter table public.reports add column if not exists commission_amount numeric default 0;
alter table public.reports add column if not exists commission_status text default 'pending';
alter table public.reports add column if not exists commission_paid_at timestamptz;
create index if not exists reports_b2b_user_idx on public.reports (b2b_user_id);

-- ١١) خصم رصيد ذرّي — يرجع null إن نفد الرصيد أو انتهى الاشتراك
create or replace function public.b2b_deduct_credit(p_subscription_id uuid)
returns int language plpgsql as $$
declare v_used int;
begin
  update public.b2b_subscriptions
     set credits_used = credits_used + 1
   where id = p_subscription_id
     and credits_used < credits_total
     and is_active = true
     and expires_at >= current_date
  returning credits_used into v_used;
  return v_used; -- null = ممنوع إصدار التقرير
end $$;

-- ١٢) تعويض: إرجاع رصيد عند فشل إصدار التقرير بعد الخصم
create or replace function public.b2b_refund_credit(p_subscription_id uuid)
returns void language plpgsql as $$
begin
  update public.b2b_subscriptions
     set credits_used = greatest(credits_used - 1, 0)
   where id = p_subscription_id;
end $$;

-- ١٣) تحديث دالة الحذف اليومية: تقارير الشركات لا تُحذف بعد ٣٠ يوماً
create or replace function public.delete_expired_data()
returns void language plpgsql as $$
begin
  delete from public.reports
   where created_at < now() - interval '30 days'
     and b2b_user_id is null;
  delete from public.leads where created_at < now() - interval '30 days';
  delete from public.b2b_verification_codes where expires_at < now() - interval '1 day';
  delete from public.b2b_sessions where expires_at < now();
end $$;

-- ١٤) RLS: تفعيل على كل جداول B2B — لا وصول مباشر من المتصفح إطلاقاً
alter table public.b2b_users enable row level security;
alter table public.b2b_verification_codes enable row level security;
alter table public.b2b_sessions enable row level security;
alter table public.b2b_trusted_devices enable row level security;
alter table public.b2b_subscriptions enable row level security;
alter table public.b2b_usage enable row level security;
alter table public.b2b_checkouts enable row level security;
alter table public.referral_partners enable row level security;
alter table public.retention_log enable row level security;
-- لا policies: anon/auth ممنوعان تماماً، وكل العمليات عبر service_role من الخادم

-- ١٥) صلاحيات service_role
grant all on public.b2b_users to service_role;
grant all on public.b2b_verification_codes to service_role;
grant all on public.b2b_sessions to service_role;
grant all on public.b2b_trusted_devices to service_role;
grant all on public.b2b_subscriptions to service_role;
grant all on public.b2b_usage to service_role;
grant all on public.b2b_checkouts to service_role;
grant all on public.referral_partners to service_role;
grant all on public.retention_log to service_role;

-- ١٦) bucket شعارات المكاتب — غير عام
insert into storage.buckets (id, name, public)
values ('b2b-logos', 'b2b-logos', false)
on conflict (id) do nothing;

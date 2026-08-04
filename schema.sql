-- ═══════════════════════════════════════════════════════════
-- مُمتثِل AI — مخطط قاعدة البيانات (Supabase / Postgres)
-- الصق هذا الملف كاملاً في Supabase SQL Editor ثم اضغط Run
-- ═══════════════════════════════════════════════════════════

-- جدول العملاء المحتملين (نتيجة الفحص المجاني)
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  contact text,
  score int,
  violations_count int,
  created_at timestamptz not null default now()
);

-- جدول المنشآت (تجمع تقارير المنشأة الواحدة لجهة الاتصال نفسها)
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  lead_contact text not null,
  business_name text not null,
  activity text not null,
  created_at timestamptz not null default now()
);

-- جدول التقارير (النتيجة الكاملة + حالة الدفع + رمز الوصول)
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  access_token text not null,
  payment_id text,
  payment_status text not null default 'unpaid',
  report_data jsonb not null,
  created_at timestamptz not null default now()
);

-- فهارس مساعدة
create index if not exists reports_payment_status_idx on public.reports (payment_status);
create index if not exists reports_lead_id_idx on public.reports (lead_id);
create index if not exists reports_business_id_idx on public.reports (business_id);
create index if not exists reports_created_at_idx on public.reports (created_at desc);
create unique index if not exists reports_access_token_idx on public.reports (access_token);
create index if not exists businesses_lead_contact_idx on public.businesses (lead_contact);

-- ملاحظة أمان: المنصة تتصل بمفتاح service_role من السيرفر فقط،
-- وهو يتجاوز سياسات RLS. لا تُنشئ أي سياسات وصول عامة لهذه الجداول،
-- ولا تُستخدم مفاتيح anon للقراءة منها إطلاقاً.
alter table public.leads enable row level security;
alter table public.reports enable row level security;
alter table public.businesses enable row level security;

-- ═══════════════════════════════════════════════════════════
-- الحذف التلقائي بعد 30 يوماً (خصوصية البيانات)
-- يتطلب تفعيل إضافة pg_cron في Supabase:
--   Database → Extensions → فعّل pg_cron
-- ═══════════════════════════════════════════════════════════
create extension if not exists pg_cron;

create or replace function public.delete_expired_data()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.reports where created_at < now() - interval '30 days';
  delete from public.leads where created_at < now() - interval '30 days';
  delete from public.businesses where created_at < now() - interval '30 days';
end;
$$;

-- جدولة يومية (03:00 UTC). إن ظهر خطأ «job already exists» فالمهمة مضبوطة مسبقاً.
select cron.schedule(
  'momtathil-daily-cleanup',
  '0 3 * * *',
  $$select public.delete_expired_data()$$
);

--- صلاحيات الجداول لدور service_role (بدونها يرفض Postgres الكتابة: permission denied for table)
grant all on public.leads to service_role;
grant all on public.businesses to service_role;
grant all on public.reports to service_role;

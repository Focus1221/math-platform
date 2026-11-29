import { Suspense } from 'react';
import { connection } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import ArenaClient from '@/components/arena/ArenaClient';
import type { Profile } from '@/types/db';

async function ArenaContent({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  await connection();
  const { code } = await searchParams;
  const supabase = await createServerSupabase();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile: Profile | null = null;
  if (user) {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();
    profile = data as Profile | null;
  }

  return (
    <ArenaClient
      profile={profile}
      initialCode={(code || '').replace(/\D/g, '').slice(0, 4)}
    />
  );
}

export default function ArenaPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-500">
          Открываем Математическую Арену...
        </div>
      }
    >
      <ArenaContent searchParams={searchParams} />
    </Suspense>
  );
}
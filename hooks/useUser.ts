import { supabase } from "@/lib/supabase";
import { User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

export function useUser() {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    // Grab the current user right away
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
    });

    // Listen for any updates
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => setUser(session?.user ?? null)
    );

    return () => subscription.unsubscribe();
  }, []);

  const name = [user?.user_metadata?.first_name, user?.user_metadata?.last_name]
    .filter((part) => typeof part === 'string' && part.trim())
    .join(' ') || user?.email || 'Your account';

  return { user, name };
}

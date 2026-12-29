import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
export async function founderClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Account service unavailable");
  const jar = await cookies();
  const client = createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) =>
        list.forEach(({ name, value, options }) =>
          jar.set(name, value, options),
        ),
    },
  });
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error || !user) throw new Error("FOUNDER_ONLY");
  const role = await client.rpc("is_founder");
  if (role.error || role.data !== true) throw new Error("FOUNDER_ONLY");
  return client;
}

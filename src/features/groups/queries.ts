import { browser } from "@/lib/supabase/browser";
export async function saveGroup(
  name: string,
  description: string,
  id?: string,
) {
  const groups = browser().from("groups");
  const values = { name, description };
  const r = await (
    id ? groups.update(values).eq("id", id) : groups.insert(values)
  )
    .select("id")
    .single();
  if (r.error) throw r.error;
}
export async function deleteGroup(id: string) {
  const r = await browser()
    .from("groups")
    .delete()
    .eq("id", id)
    .select("id")
    .single();
  if (r.error) throw r.error;
}

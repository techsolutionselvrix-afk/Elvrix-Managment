import { rpc } from "@/lib/supabase/browser";
import { uploadPhoto } from "@/lib/storage";
export async function saveProfile(
  id: string,
  f: Record<string, string>,
  file: File | undefined,
  path: string | null,
) {
  const avatar = file ? await uploadPhoto(file, id) : path;
  await rpc("update_my_profile", {
    p_full_name: f.name,
    p_contact_email: f.email || null,
    p_phone: f.phone || null,
    p_avatar_path: avatar,
  });
}

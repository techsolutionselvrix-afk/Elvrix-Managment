import { api } from "@/lib/api";
import { uploadPhoto } from "@/lib/storage";
export async function saveProfile(
  f: Record<string, string>,
  file: File | undefined,
  path: string | null,
) {
  const avatar = file ? await uploadPhoto(file) : path;
  await api("/v1/me/profile", {
    method: "PATCH",
    body: {
      full_name: f.name,
      contact_email: f.email || null,
      phone: f.phone || null,
      avatar_path: avatar,
    },
  });
}

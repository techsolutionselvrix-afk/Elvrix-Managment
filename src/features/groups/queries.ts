import { api } from "@/lib/api";
export async function saveGroup(
  name: string,
  description: string,
  id?: string,
) {
  const body = { name, description: description || null };
  await (id
    ? api("/v1/groups/" + id, { method: "PATCH", body })
    : api("/v1/groups", { method: "POST", body }));
}
export async function deleteGroup(id: string) {
  await api("/v1/groups/" + id, { method: "DELETE" });
}

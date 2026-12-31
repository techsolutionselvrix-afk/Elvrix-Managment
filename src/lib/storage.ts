"use client";
import { api, upload } from "./api";
import { types } from "./file-validation";
type Stored = { path: string; file_name: string };
export async function uploadWorkFile(
  file: File,
  progress: (percent: number) => void,
) {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!Object.hasOwn(types, extension)) throw new Error("FILE_NOT_FOUND");
  return upload<Stored>("/v1/updates/files", file, progress);
}
export async function openFile(path: string) {
  // Open the tab first so pop-up blockers allow it, then point it at the link.
  const tab = window.open("", "_blank");
  try {
    const { url } = await api<{ url: string }>("/v1/files/url", {
      query: { bucket: "work-files", path },
    });
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else window.location.assign(url);
  } catch (e) {
    tab?.close();
    throw e;
  }
}
/** Saves to your own profile, or to a member's when their id is given (founder). */
export async function uploadPhoto(file: File, memberId?: string) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 2097152
  )
    throw new Error("INVALID_PHOTO");
  const r = await upload<{ path: string }>(
    memberId ? "/v1/members/" + memberId + "/avatar" : "/v1/me/avatar",
    file,
  );
  return r.path;
}

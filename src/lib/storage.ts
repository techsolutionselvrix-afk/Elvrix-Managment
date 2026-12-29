import { browser } from "./supabase/browser";
import { types } from "./file-validation";
import { uid } from "./workspace";
export async function uploadWorkFile(
  file: File,
  owner: string,
  day: string,
  progress: (percent: number) => void,
) {
  const extension = file.name
    .split(".")
    .pop()
    ?.toLowerCase() as keyof typeof types;
  if (!Object.hasOwn(types, extension)) throw new Error("FILE_NOT_FOUND");
  const path = owner + "/" + day + "/" + uid() + "." + extension;
  const {
    data: { session },
  } = await browser().auth.getSession();
  if (!session || session.user.id !== owner)
    throw new Error("SESSION_REQUIRED");
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) throw new Error("SESSION_REQUIRED");
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", base + "/storage/v1/object/work-files/" + path);
    xhr.setRequestHeader("Authorization", "Bearer " + session.access_token);
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("Content-Type", types[extension]);
    xhr.timeout = 120000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.round((e.loaded * 100) / e.total));
    };
    const fail = () => reject(new Error("FILE_NOT_FOUND"));
    xhr.onerror = fail;
    xhr.ontimeout = fail;
    xhr.onabort = fail;
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else fail();
    };
    xhr.send(file);
  });
  return { path, file_name: file.name };
}
export async function openFile(path: string) {
  const r = await browser()
    .storage.from("work-files")
    .createSignedUrl(path, 300);
  if (r.error) throw r.error;
  const link = document.createElement("a");
  link.href = r.data.signedUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.click();
}
export async function uploadPhoto(file: File, id: string) {
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[
    file.type
  ];
  if (!ext || file.size > 2097152) throw new Error("INVALID_PHOTO");
  const path = id + "/" + uid() + "." + ext;
  const r = await browser()
    .storage.from("avatars")
    .upload(path, file, { contentType: file.type });
  if (r.error) throw r.error;
  return path;
}

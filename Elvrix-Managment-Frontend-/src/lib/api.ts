"use client";
import { browser } from "./supabase/browser";

export const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

/** An error returned by the Elvrix API. `message` is ready to show. */
export class ApiFailure extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
  ) {
    super(code);
    this.friendly = message;
  }
  friendly: string;
}

async function token() {
  const {
    data: { session },
  } = await browser().auth.getSession();
  return session?.access_token;
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  auth?: boolean;
};

export function url(path: string, query?: Options["query"]) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {}))
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  const qs = params.toString();
  return apiUrl + path + (qs ? "?" + qs : "");
}

async function failure(response: Response) {
  let code = "UPSTREAM_ERROR",
    message = "Something went wrong. Try again in a minute.";
  try {
    const body = await response.json();
    code = body?.error?.code ?? code;
    message = body?.error?.message ?? message;
  } catch {}
  return new ApiFailure(code, message, response.status);
}

export async function api<T = unknown>(
  path: string,
  { method = "GET", body, query, auth = true }: Options = {},
): Promise<T> {
  if (!apiUrl) throw new ApiFailure("SERVICE_UNAVAILABLE", "The API is not configured.", 0);
  const headers: Record<string, string> = {};
  if (auth) {
    const t = await token();
    if (!t) throw new ApiFailure("SESSION_REQUIRED", "Sign in to access your account.", 401);
    headers.Authorization = "Bearer " + t;
  }
  const form = body instanceof FormData;
  if (body !== undefined && !form) headers["Content-Type"] = "application/json";
  const response = await fetch(url(path, query), {
    method,
    headers,
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
  });
  if (!response.ok) throw await failure(response);
  if (response.status === 204) return undefined as T;
  const type = response.headers.get("content-type") ?? "";
  return (type.includes("json") ? await response.json() : await response.blob()) as T;
}

/** Multipart upload with progress (fetch has no upload progress events). */
export async function upload<T>(
  path: string,
  file: File,
  progress?: (percent: number) => void,
): Promise<T> {
  const t = await token();
  if (!t) throw new ApiFailure("SESSION_REQUIRED", "Sign in to access your account.", 401);
  const data = new FormData();
  data.append("file", file, file.name);
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url(path));
    xhr.setRequestHeader("Authorization", "Bearer " + t);
    xhr.timeout = 120000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress?.(Math.round((e.loaded * 100) / e.total));
    };
    const offline = () =>
      reject(new ApiFailure("FILE_NOT_FOUND", "The upload did not finish. Try again.", 0));
    xhr.onerror = offline;
    xhr.ontimeout = offline;
    xhr.onabort = offline;
    xhr.onload = () => {
      let body: { error?: { code: string; message: string } } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300) resolve(body as T);
      else
        reject(
          new ApiFailure(
            body.error?.code ?? "FILE_NOT_FOUND",
            body.error?.message ?? "The upload did not finish. Try again.",
            xhr.status,
          ),
        );
    };
    xhr.send(data);
  });
}

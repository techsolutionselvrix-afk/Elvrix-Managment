import { ApiFailure } from "./api";
const messages: Record<string, string> = {
  DUPLICATE_HOLIDAY: "A holiday already exists on that date.",
  DUPLICATE_ENTRY: "This entry already exists. Check the list before retrying.",
  INVALID_PHOTO: "Choose a JPEG, PNG or WebP up to 2 MB.",
  42501: "You no longer have access to this.",
  CLOCK_UNAVAILABLE: "Server time is unavailable. Try again.",
  SESSION_REQUIRED: "Sign in to access your account.",
  TITLE_REQUIRED: "Add a title for this update.",
  NOTE_OR_FILE_REQUIRED: "Write a note or attach a PDF or Excel file.",
  FILE_NOT_FOUND:
    "One file did not finish uploading. Remove it and add it again.",
  NAME_REQUIRED: "Enter your name.",
  FOUNDER_ONLY: "Only the founder can do this.",
  REASON_REQUIRED: "Write a reason for this change.",
  FUTURE_DATE: "You cannot mark attendance for a future date.",
  CREATE_FAILED: "The member was not created. Try again.",
  RESET_FAILED: "The password was not changed. The old one still works.",
  23503: "Move everyone out of this group first.",
  23505: "A group with this name already exists.",
};
export function errorMessage(
  error: { message: string; code?: string },
  opening?: string,
) {
  if (error.message === "SITE_CLOSED")
    return (
      "The site is closed." + (opening ? " It opens at " + opening + "." : "")
    );
  if (
    (typeof navigator !== "undefined" && !navigator.onLine) ||
    /failed to fetch/i.test(error.message)
  )
    return "You are offline. Your text is safe, try again when connected.";
  return (
    [error.message, error.code]
      .map((k) => (k && Object.hasOwn(messages, k) ? messages[k] : undefined))
      .find(Boolean) ?? "Something went wrong. Try again in a minute."
  );
}
const aliases: Record<string, string> = {
  FORBIDDEN: "42501",
  GROUP_IN_USE: "23503",
  DUPLICATE_GROUP: "23505",
  DUPLICATE: "23505",
  INVALID_PHOTO: "INVALID_PHOTO",
};
export function friendly(error: unknown) {
  if (
    (typeof navigator !== "undefined" && !navigator.onLine) ||
    (error instanceof TypeError && /fetch/i.test(error.message))
  )
    return errorMessage({ message: "Failed to fetch" });
  if (error instanceof ApiFailure) {
    // Keep the wording the screens always used; fall back to the API's sentence.
    const code = aliases[error.code] ?? error.code;
    if (code === "SITE_CLOSED" || Object.hasOwn(messages, code))
      return errorMessage({ message: code });
    return error.friendly;
  }
  const e = error as { message?: string; code?: string };
  return errorMessage({ message: e?.message ?? "", code: e?.code });
}

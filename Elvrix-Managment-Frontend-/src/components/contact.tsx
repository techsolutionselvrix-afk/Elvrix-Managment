/** Email and phone as tappable links. Shows nothing when neither is filled in. */
export function Contact({
  email,
  phone,
}: {
  email: string | null;
  phone: string | null;
}) {
  if (!email && !phone) return null;
  return (
    <p className="flex flex-wrap gap-x-4 text-sm text-cyan">
      {email && (
        <a className="break-all py-1" href={"mailto:" + email}>
          {email}
        </a>
      )}
      {phone && (
        <a className="py-1" href={"tel:" + phone.replace(/[^+\d]/g, "")}>
          {phone}
        </a>
      )}
    </p>
  );
}

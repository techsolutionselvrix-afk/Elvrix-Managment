export function teamEmail(teamId: string) {
  const id = teamId.replace(/\s+/g, "").toLowerCase();
  if (!/^elx-\d{3,}$/.test(id)) throw new Error("Invalid team ID");
  return id + "@team.elvrixtechsolutions.com";
}

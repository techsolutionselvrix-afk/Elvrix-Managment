import { cookies } from "next/headers";
import { Login } from "@/features/auth/login";
export default async function Home() {
  const team = (await cookies()).get("portal")?.value === "team";
  return <Login team={team} />;
}

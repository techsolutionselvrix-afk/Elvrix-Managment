import { cookies } from "next/headers";
import { Opening } from "@/components/motion/opening";
import { Login } from "@/features/auth/login";
export default async function Home() {
  const team = (await cookies()).get("portal")?.value === "team";
  return (
    <>
      <Login team={team} />
      <Opening loginPath={team ? "/team/login" : "/founder/login"} />
    </>
  );
}

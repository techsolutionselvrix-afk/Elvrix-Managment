"use client";
import { Opening } from "@/components/motion/opening";
import { Login } from "@/features/auth/login";
export default function Home() {
  return (
    <>
      <Login
        team={
          typeof window !== "undefined" &&
          sessionStorage.getItem("portal") === "team"
        }
      />
      <Opening />
    </>
  );
}

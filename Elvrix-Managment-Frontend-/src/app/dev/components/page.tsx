import { notFound } from "next/navigation";
import Showcase from "./component-showcase";
export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <Showcase />;
}

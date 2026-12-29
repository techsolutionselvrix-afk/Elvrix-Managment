"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useWorkspace } from "@/lib/workspace";
import { Updates } from "@/features/updates/updates";
export default function Group() {
  const { id } = useParams<{ id: string }>();
  const { data } = useWorkspace();
  const group = data.groups.find((g) => g.id === id);
  return (
    <>
      <Link href="/founder/groups" className="nav-item">
        ← All groups
      </Link>
      {group ? (
        <>
          <h2>{group.name}</h2>
          <p className="subtle">{group.description}</p>
          <Updates groupId={id} />
        </>
      ) : (
        <p>Group unavailable in this preview.</p>
      )}
    </>
  );
}

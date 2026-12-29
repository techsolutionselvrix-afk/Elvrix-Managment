"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useGroups } from "@/lib/records";
import { QueryState } from "@/components/ui/query-state";
import { Updates } from "@/features/updates/updates";
export default function Group() {
  const { id } = useParams<{ id: string }>();
  const query = useGroups();
  if (!query.data || query.error) return <QueryState queries={[query]} />;
  const data = { groups: query.data };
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
        <p>Group not found. Return to All groups.</p>
      )}
    </>
  );
}

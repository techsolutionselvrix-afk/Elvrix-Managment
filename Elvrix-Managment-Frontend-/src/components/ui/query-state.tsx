import { ErrorState } from "./error-state";
import { Skeleton } from "./skeleton";
import { friendly } from "@/lib/errors";
type Read = { error: unknown; refetch: () => Promise<unknown> };
export function QueryState({ queries }: { queries: Read[] }) {
  const failed = queries.find((q) => q.error);
  return failed ? (
    <ErrorState
      message={friendly(failed.error)}
      retry={() => void failed.refetch()}
    />
  ) : (
    <Skeleton className="h-36" />
  );
}
export function Problem({ message }: { message: string }) {
  return message ? (
    <p role="alert" className="text-absent">
      {message}
    </p>
  ) : null;
}

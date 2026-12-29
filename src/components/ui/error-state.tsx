import { CircleAlert } from "lucide-react";
import { Button } from "./button";
export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="grid justify-items-center gap-3 text-center text-absent py-4"
    >
      <CircleAlert />
      {message}
      {retry && (
        <Button variant="secondary" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  );
}

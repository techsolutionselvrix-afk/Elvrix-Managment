"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { browser, connected } from "./supabase/browser";
export function useSessionChanges() {
  const client = useQueryClient();
  useEffect(() => {
    if (!connected) return;
    const { data } = browser().auth.onAuthStateChange((event, session) => {
      const previous = client.getQueryData<{ id?: string }>(["me"]);
      if (
        event === "SIGNED_OUT" ||
        (event === "SIGNED_IN" &&
          previous?.id &&
          previous.id !== session?.user.id)
      ) {
        if (event === "SIGNED_IN") window.location.replace("/");
        else {
          client.setQueryData(["me"], null);
          client.removeQueries({
            predicate: ({ queryKey }) =>
              !["me", "clock"].includes(String(queryKey[0])),
          });
        }
      }
    });
    return () => data.subscription.unsubscribe();
  }, [client]);
}

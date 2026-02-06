"use client";

import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { SyncStatus } from "@/types/record";

export function SyncButton() {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [polling, setPolling] = useState(false);
  const queryClient = useQueryClient();

  const checkStatus = async () => {
    try {
      const response = await fetch("/api/sync");
      const data: SyncStatus = await response.json();
      setStatus(data);

      if (data.isRunning) {
        setPolling(true);
      } else if (polling) {
        setPolling(false);
        // Refresh collection when sync completes
        queryClient.invalidateQueries({ queryKey: ["collection"] });
      }
    } catch (error) {
      console.error("Failed to check sync status:", error);
    }
  };

  useEffect(() => {
    checkStatus();
  }, []);

  useEffect(() => {
    if (!polling) return;

    const interval = setInterval(checkStatus, 2000);
    return () => clearInterval(interval);
  }, [polling]);

  const startSync = async () => {
    try {
      const response = await fetch("/api/sync", { method: "POST" });
      if (response.ok) {
        setPolling(true);
        checkStatus();
      }
    } catch (error) {
      console.error("Failed to start sync:", error);
    }
  };

  const isRunning = status?.isRunning ?? false;

  return (
    <div className="flex items-center gap-4">
      <Button onClick={startSync} disabled={isRunning}>
        {isRunning
          ? `Syncing... ${status?.progress || 0}/${status?.total || "?"}`
          : "Sync from Discogs"}
      </Button>
      {status?.lastSync && (
        <span className="text-sm text-muted-foreground">
          Last sync: {new Date(status.lastSync).toLocaleDateString()}
        </span>
      )}
      {status?.error && (
        <span className="text-sm text-destructive">{status.error}</span>
      )}
    </div>
  );
}

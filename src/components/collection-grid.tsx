"use client";

import { useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { Record } from "@/types/record";
import { RecordCard } from "./record-card";
import { RecordExpanded } from "./record-expanded";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Shuffle } from "lucide-react";

async function fetchCollection(): Promise<Record[]> {
  const response = await fetch("/api/collection");
  if (!response.ok) {
    throw new Error("Failed to fetch collection");
  }
  return response.json();
}

const COLS = {
  base: 2,
  sm: 3,
  md: 4,
  lg: 5,
  xl: 6,
};

function getColCount(): number {
  if (typeof window === "undefined") return COLS.base;
  const width = window.innerWidth;
  if (width >= 1280) return COLS.xl;
  if (width >= 1024) return COLS.lg;
  if (width >= 768) return COLS.md;
  if (width >= 640) return COLS.sm;
  return COLS.base;
}

export function CollectionGrid() {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const { data: records, isLoading, error } = useQuery({
    queryKey: ["collection"],
    queryFn: fetchCollection,
  });

  const handleRandom = useCallback(() => {
    if (!records || records.length === 0) return;
    const randomRecord = records[Math.floor(Math.random() * records.length)];
    setExpandedId(randomRecord.id);
    setTimeout(() => {
      document.querySelector(`[data-record-id="${randomRecord.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  }, [records]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="aspect-square w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-destructive">Failed to load collection</p>
        <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
      </div>
    );
  }

  if (!records || records.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">No records in your collection yet.</p>
        <p className="text-sm text-muted-foreground mt-2">
          Click &quot;Sync from Discogs&quot; to import your collection.
        </p>
      </div>
    );
  }

  const expandedRecord = expandedId ? records.find((r) => r.id === expandedId) : null;
  const expandedIndex = expandedId ? records.findIndex((r) => r.id === expandedId) : -1;
  const colCount = getColCount();
  const expandAfterIndex = expandedIndex >= 0 ? Math.floor(expandedIndex / colCount) * colCount + colCount - 1 : -1;

  const items: React.ReactNode[] = [];
  records.forEach((record, index) => {
    items.push(
      <div key={record.id} data-record-id={record.id}>
        <RecordCard
          record={record}
          isExpanded={record.id === expandedId}
          onToggle={() => setExpandedId(record.id === expandedId ? null : record.id)}
        />
      </div>
    );

    if (index === expandAfterIndex && expandedRecord) {
      items.push(
        <div key={`expanded-${expandedId}`} className="col-span-full">
          <RecordExpanded record={expandedRecord} onClose={() => setExpandedId(null)} />
        </div>
      );
    }
  });

  // Handle case where expanded item is in the last incomplete row
  if (expandedRecord && expandAfterIndex >= records.length) {
    items.push(
      <div key={`expanded-${expandedId}`} className="col-span-full">
        <RecordExpanded record={expandedRecord} onClose={() => setExpandedId(null)} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 flex items-center gap-4 bg-background py-2">
        <Button variant="outline" size="sm" onClick={handleRandom}>
          <Shuffle className="h-4 w-4 mr-2" />
          Random
        </Button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
        {items}
      </div>
    </div>
  );
}

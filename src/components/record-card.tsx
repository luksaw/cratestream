"use client";

import Image from "next/image";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Record } from "@/types/record";

interface RecordCardProps {
  record: Record;
  isExpanded: boolean;
  onToggle: () => void;
}

export function RecordCard({ record, isExpanded, onToggle }: RecordCardProps) {
  const genres = record.genres ? JSON.parse(record.genres) : [];

  return (
    <Card
      className={`cursor-pointer hover:ring-2 hover:ring-primary transition-all overflow-hidden ${
        isExpanded ? "ring-2 ring-primary" : ""
      }`}
      onClick={onToggle}
    >
      <div className="aspect-square relative">
        {record.coverImage ? (
          <Image
            src={record.coverImage}
            alt={`${record.artist} - ${record.title}`}
            fill
            className="object-cover"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
          />
        ) : (
          <div className="w-full h-full bg-muted flex items-center justify-center">
            <span className="text-muted-foreground text-sm">No Image</span>
          </div>
        )}
      </div>
      <div className="p-2">
        <p className="font-medium text-sm truncate">{record.artist}</p>
        <p className="text-sm text-muted-foreground truncate">{record.title}</p>
        <div className="flex gap-1 mt-1 flex-wrap">
          {record.year && (
            <Badge variant="secondary" className="text-xs">
              {record.year}
            </Badge>
          )}
          {genres.slice(0, 1).map((genre: string) => (
            <Badge key={genre} variant="outline" className="text-xs">
              {genre}
            </Badge>
          ))}
        </div>
      </div>
    </Card>
  );
}

"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Record, Track } from "@/types/record";
import { StreamingButtons } from "./streaming-buttons";
import { Tracklist } from "./tracklist";

const VinylScene = dynamic(
  () => import("@/components/three/vinyl-scene").then((mod) => mod.VinylScene),
  { ssr: false }
);

interface RecordExpandedProps {
  record: Record;
  onClose: () => void;
}

export function RecordExpanded({ record, onClose }: RecordExpandedProps) {
  const [tracklist, setTracklist] = useState<Track[]>([]);
  const [loadingTracklist, setLoadingTracklist] = useState(true);

  const genres = record.genres ? JSON.parse(record.genres) : [];
  const styles = record.styles ? JSON.parse(record.styles) : [];
  const labels = record.labels ? JSON.parse(record.labels) : [];

  useEffect(() => {
    async function fetchTracklist() {
      setLoadingTracklist(true);
      try {
        const response = await fetch(`/api/records/${record.id}/tracklist`);
        if (response.ok) {
          const data = await response.json();
          setTracklist(data.tracklist || []);
        }
      } catch (error) {
        console.error("Failed to fetch tracklist:", error);
      } finally {
        setLoadingTracklist(false);
      }
    }

    fetchTracklist();
  }, [record.id]);

  return (
    <Card className="mt-2 border-primary">
      <CardHeader className="pb-2">
        <div className="flex justify-between items-start">
          <CardTitle className="text-lg">
            {record.artist} - {record.title}
          </CardTitle>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left column: 3D Vinyl */}
          <div className="aspect-square md:aspect-auto md:min-h-[350px] rounded-lg overflow-hidden bg-black/5">
            <VinylScene coverImage={record.coverImage} />
          </div>

          {/* Right column: Metadata */}
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {record.year && <Badge>{record.year}</Badge>}
              {record.format && <Badge variant="secondary">{record.format}</Badge>}
              {record.rating && record.rating > 0 && (
                <Badge variant="outline">{"★".repeat(record.rating)}</Badge>
              )}
            </div>

            {genres.length > 0 && (
              <div>
                <p className="text-sm font-medium mb-1">Genres</p>
                <div className="flex flex-wrap gap-1">
                  {genres.map((genre: string) => (
                    <Badge key={genre} variant="outline">
                      {genre}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {styles.length > 0 && (
              <div>
                <p className="text-sm font-medium mb-1">Styles</p>
                <div className="flex flex-wrap gap-1">
                  {styles.map((style: string) => (
                    <Badge key={style} variant="outline">
                      {style}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {labels.length > 0 && (
              <div>
                <p className="text-sm font-medium mb-1">Labels</p>
                <p className="text-sm text-muted-foreground">{labels.join(", ")}</p>
              </div>
            )}

            <div>
              <p className="text-sm font-medium mb-2">Tracklist</p>
              <Tracklist tracks={tracklist} artist={record.artist} loading={loadingTracklist} />
            </div>

            <StreamingButtons record={record} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Track } from "@/types/record";

interface TracklistProps {
  tracks: Track[];
  artist: string;
  loading: boolean;
}

type ServiceType = "spotify" | "youtube" | "bandcamp";

interface TrackEmbed {
  trackIndex: number;
  service: ServiceType;
  embedUrl: string;
  title: string;
}

export function Tracklist({ tracks, artist, loading }: TracklistProps) {
  const [searchingTrack, setSearchingTrack] = useState<{ index: number; service: ServiceType } | null>(null);
  const [trackEmbed, setTrackEmbed] = useState<TrackEmbed | null>(null);

  const searchTrack = async (track: Track, index: number, service: ServiceType) => {
    setSearchingTrack({ index, service });
    try {
      const query = `${artist} ${track.title}`;
      const response = await fetch(
        `/api/search/${service}/track?q=${encodeURIComponent(query)}`
      );
      if (response.ok) {
        const data = await response.json();
        if (data.found && data.embedUrl) {
          setTrackEmbed({
            trackIndex: index,
            service,
            embedUrl: data.embedUrl,
            title: track.title,
          });
        }
      }
    } catch (error) {
      console.error(`Failed to search track on ${service}:`, error);
    } finally {
      setSearchingTrack(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-1">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
    );
  }

  if (tracks.length === 0) {
    return <p className="text-sm text-muted-foreground">No tracklist available</p>;
  }

  return (
    <div className="space-y-2">
      <div className="space-y-1 max-h-64 overflow-y-auto">
        {tracks.map((track, index) => (
          <div key={index}>
            <div
              className={`flex items-center gap-2 text-sm py-1.5 px-2 rounded hover:bg-muted group ${
                trackEmbed?.trackIndex === index ? "bg-muted" : ""
              }`}
            >
              <span className="text-muted-foreground w-8 shrink-0">
                {track.position || `${index + 1}.`}
              </span>
              <span className="flex-1 truncate">{track.title}</span>
              {track.duration && (
                <span className="text-muted-foreground text-xs mr-2">
                  {track.duration}
                </span>
              )}
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 text-xs bg-[#1DB954] hover:bg-[#1ed760] text-white"
                  onClick={() => searchTrack(track, index, "spotify")}
                  disabled={searchingTrack?.index === index && searchingTrack?.service === "spotify"}
                  title="Play on Spotify"
                >
                  {searchingTrack?.index === index && searchingTrack?.service === "spotify" ? "..." : "S"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 text-xs bg-[#FF0000] hover:bg-[#cc0000] text-white"
                  onClick={() => searchTrack(track, index, "youtube")}
                  disabled={searchingTrack?.index === index && searchingTrack?.service === "youtube"}
                  title="Play on YouTube"
                >
                  {searchingTrack?.index === index && searchingTrack?.service === "youtube" ? "..." : "Y"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 text-xs bg-[#629aa9] hover:bg-[#4a7a88] text-white"
                  onClick={() => searchTrack(track, index, "bandcamp")}
                  disabled={searchingTrack?.index === index && searchingTrack?.service === "bandcamp"}
                  title="Play on Bandcamp"
                >
                  {searchingTrack?.index === index && searchingTrack?.service === "bandcamp" ? "..." : "B"}
                </Button>
              </div>
            </div>
            {trackEmbed?.trackIndex === index && (
              <div className="mt-2 mb-2 ml-8 relative">
                <Button
                  variant="ghost"
                  size="sm"
                  className="absolute top-1 right-1 z-10 h-6 px-2 text-xs"
                  onClick={() => setTrackEmbed(null)}
                >
                  ✕
                </Button>
                {trackEmbed.service === "spotify" && (
                  <iframe
                    src={trackEmbed.embedUrl}
                    width="100%"
                    height="80"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    loading="lazy"
                    className="rounded-lg"
                  />
                )}
                {trackEmbed.service === "youtube" && (
                  <iframe
                    src={trackEmbed.embedUrl}
                    width="100%"
                    height="200"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="rounded-lg"
                  />
                )}
                {trackEmbed.service === "bandcamp" && (
                  <iframe
                    style={{ border: 0, width: "100%", height: "42px" }}
                    src={trackEmbed.embedUrl}
                    seamless
                  />
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

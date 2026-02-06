"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Record } from "@/types/record";
import { Skeleton } from "@/components/ui/skeleton";

interface StreamingButtonsProps {
  record: Record;
}

type ServiceType = "spotify" | "youtube" | "bandcamp";

interface YouTubeTrack {
  videoId: string;
  title: string;
  embedUrl: string;
}

export function StreamingButtons({ record }: StreamingButtonsProps) {
  const [searching, setSearching] = useState<ServiceType | null>(null);
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [embedService, setEmbedService] = useState<ServiceType | null>(null);
  const [notFound, setNotFound] = useState<ServiceType | null>(null);
  const [youtubeTracks, setYoutubeTracks] = useState<YouTubeTrack[]>([]);

  const existingLinks = record.streamingLinks.reduce(
    (acc, link) => {
      acc[link.service as ServiceType] = link;
      return acc;
    },
    {} as { [key in ServiceType]?: (typeof record.streamingLinks)[0] }
  );

  const searchService = async (service: ServiceType) => {
    setSearching(service);
    setNotFound(null);
    setYoutubeTracks([]);
    try {
      const query = `${record.artist} - ${record.title}`;
      const response = await fetch(
        `/api/search/${service}?q=${encodeURIComponent(query)}`
      );
      if (response.ok) {
        const data = await response.json();
        if (data.found === false) {
          setNotFound(service);
          return;
        }
        if (service === "youtube" && data.tracks) {
          setYoutubeTracks(data.tracks);
          setEmbedService("youtube");
        } else if (data.embedUrl) {
          setEmbedUrl(data.embedUrl);
          setEmbedService(service);
        } else if (data.url) {
          window.open(data.url, "_blank");
        }
      }
    } catch (error) {
      console.error(`Failed to search ${service}:`, error);
    } finally {
      setSearching(null);
    }
  };

  const playExisting = (service: ServiceType) => {
    const link = existingLinks[service];
    if (link?.embedUrl) {
      setEmbedUrl(link.embedUrl);
      setEmbedService(service);
    } else if (link?.url) {
      window.open(link.url, "_blank");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2 flex-wrap">
        <Button
          variant={existingLinks.spotify ? "default" : "outline"}
          size="sm"
          onClick={() =>
            existingLinks.spotify ? playExisting("spotify") : searchService("spotify")
          }
          disabled={searching === "spotify"}
          className="bg-[#1DB954] hover:bg-[#1ed760] text-white"
        >
          {searching === "spotify" ? "Searching..." : "Spotify"}
        </Button>

        <Button
          variant={existingLinks.youtube ? "default" : "outline"}
          size="sm"
          onClick={() =>
            existingLinks.youtube ? playExisting("youtube") : searchService("youtube")
          }
          disabled={searching === "youtube"}
          className="bg-[#FF0000] hover:bg-[#cc0000] text-white"
        >
          {searching === "youtube" ? "Searching..." : "YouTube"}
        </Button>

        <Button
          variant={existingLinks.bandcamp ? "default" : "outline"}
          size="sm"
          onClick={() =>
            existingLinks.bandcamp ? playExisting("bandcamp") : searchService("bandcamp")
          }
          disabled={searching === "bandcamp"}
          className="bg-[#629aa9] hover:bg-[#4a7a88] text-white"
        >
          {searching === "bandcamp" ? "Searching..." : "Bandcamp"}
        </Button>
      </div>

      {searching && <Skeleton className="w-full h-20" />}

      {notFound && !searching && !embedUrl && (
        <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
          <p className="text-sm text-muted-foreground">
            No {notFound.charAt(0).toUpperCase() + notFound.slice(1)} results found for this album.
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setNotFound(null)}
          >
            Dismiss
          </Button>
        </div>
      )}

      {((embedUrl && embedService) || (youtubeTracks.length > 0 && embedService === "youtube")) && !searching && (
        <div className="relative">
          <Button
            variant="ghost"
            size="sm"
            className="absolute top-2 right-2 z-10"
            onClick={() => {
              setEmbedUrl(null);
              setEmbedService(null);
              setYoutubeTracks([]);
            }}
          >
            Close Player
          </Button>
          {embedService === "spotify" && embedUrl && (
            <iframe
              src={embedUrl}
              width="100%"
              height="352"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              className="rounded-lg"
            />
          )}
          {embedService === "youtube" && youtubeTracks.length > 0 && (
            <div className="space-y-2 pt-8">
              <p className="text-sm text-muted-foreground mb-2">
                Found {youtubeTracks.length} tracks
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {youtubeTracks.map((track) => (
                  <div key={track.videoId} className="space-y-1">
                    <iframe
                      src={track.embedUrl}
                      width="100%"
                      height="200"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="rounded-lg"
                    />
                    <p className="text-xs text-muted-foreground truncate px-1">
                      {track.title}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {embedService === "bandcamp" && embedUrl && (
            <iframe
              style={{ border: 0, width: "100%", height: "120px" }}
              src={embedUrl}
              seamless
            />
          )}
        </div>
      )}
    </div>
  );
}

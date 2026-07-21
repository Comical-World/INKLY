import { useState, useEffect } from "react";
import { Images, Loader2 } from "lucide-react";
import { voiceStorage } from "../lib/voiceStorage";

export function MomentImage({ url, alt, className }: { url: string; alt: string; className?: string }) {
  const [src, setSrc] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let localUrl = "";

    const loadSrc = async () => {
      if (!url) {
        setError(true);
        setLoading(false);
        return;
      }

      if (url.startsWith("local-image://")) {
        const id = url.replace("local-image://", "");
        try {
          const blob = await voiceStorage.getImage(id);
          if (blob && active) {
            localUrl = URL.createObjectURL(blob);
            setSrc(localUrl);
            setError(false);
          } else {
            setError(true);
          }
        } catch (err) {
          setError(true);
        } finally {
          setLoading(false);
        }
      } else {
        setSrc(url);
        setError(false);
      }
    };

    loadSrc();

    return () => {
      active = false;
      if (localUrl) {
        URL.revokeObjectURL(localUrl);
      }
    };
  }, [url]);

  if (loading) {
    return (
      <div className={`flex items-center justify-center bg-muted animate-pulse-soft ${className}`}>
        <Loader2 className="size-5 animate-spin text-muted-foreground/45" />
      </div>
    );
  }

  if (error || !src) {
    return (
      <div className={`flex flex-col items-center justify-center bg-muted border border-dashed border-border ${className}`}>
        <Images className="size-6 text-muted-foreground/45" />
        <span className="text-[10px] text-muted-foreground/60 mt-1 font-semibold">Image unavailable</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => {
        setError(true);
        setLoading(false);
      }}
      onLoad={() => {
        setLoading(false);
      }}
    />
  );
}

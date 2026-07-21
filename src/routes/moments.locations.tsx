import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, MapPin, Loader2 } from "lucide-react";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/moments/locations")({
  head: () => ({ meta: [{ title: "Places — INKLY" }] }),
  component: Locations,
});

interface MomentLocationItem {
  location?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

function Locations() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch moments
  const { data: dbMoments = [], isLoading } = useQuery<MomentLocationItem[]>({
    queryKey: ["moments", user?.id],
    queryFn: async () => {
      if (!user) return [];
      if (user.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:moments") : null;
        return local ? JSON.parse(local) : [];
      }
      const { data, error } = await supabase
        .from("moments")
        .select("location, latitude, longitude")
        .order("taken_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  if (loading || (!user && !loading)) {
    return null;
  }

  // Aggregate moments by location
  const placesMap: Record<string, { count: number; region: string; lat: number; lng: number }> = {};
  
  dbMoments.forEach((m) => {
    if (m.location) {
      const loc = m.location.trim();
      const parts = loc.split(",");
      const cityName = parts[0].trim();
      const regionName = parts[1] ? parts[1].trim() : "Archive";

      if (!placesMap[cityName]) {
        // Fallback coordinates based on cities for visual plotting on map
        let defaultLat = 51.5; // London
        let defaultLng = -0.1;
        
        if (cityName.toLowerCase() === "oslo") {
          defaultLat = 59.9;
          defaultLng = 10.7;
        } else if (cityName.toLowerCase() === "paris") {
          defaultLat = 48.8;
          defaultLng = 2.3;
        } else if (cityName.toLowerCase() === "lisbon") {
          defaultLat = 38.7;
          defaultLng = -9.1;
        } else if (cityName.toLowerCase() === "reykjavík" || cityName.toLowerCase() === "reykjavik") {
          defaultLat = 64.1;
          defaultLng = -21.8;
        } else {
          // Semi-randomize other locations in Western Europe range
          defaultLat = 40 + Math.random() * 20;
          defaultLng = -10 + Math.random() * 25;
        }

        placesMap[cityName] = {
          count: 0,
          region: regionName,
          lat: m.latitude ? Number(m.latitude) : defaultLat,
          lng: m.longitude ? Number(m.longitude) : defaultLng,
        };
      }
      placesMap[cityName].count++;
    }
  });

  const places = Object.entries(placesMap).map(([name, data]) => {
    // Project geographic coordinates onto the simple visual vector map container (ranges 10% to 90%)
    // Europe centric projection
    const topVal = 70 - (data.lat - 35) * 2.2;
    const leftVal = 45 + (data.lng + 10) * 1.3;
    
    return {
      name,
      count: data.count,
      region: data.region,
      top: `${Math.max(10, Math.min(85, topVal))}%`,
      left: `${Math.max(10, Math.min(85, leftVal))}%`,
    };
  });

  return (
    <div className="flex flex-col">
      <header className="flex items-center gap-3 px-6 pb-2 pt-14">
        <Link to="/moments" className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-hairline">
          <ChevronLeft className="size-4" />
        </Link>
        <h1 className="font-serif text-3xl italic">Places</h1>
      </header>

      {isLoading ? (
        <div className="flex justify-center items-center py-32">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : places.length === 0 ? (
        <div className="px-6 pt-12 text-center flex flex-col items-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-muted mb-4">
            <MapPin className="size-6 text-muted-foreground" />
          </div>
          <h3 className="font-serif text-lg italic text-ink">No places recorded</h3>
          <p className="text-sm text-muted-foreground max-w-xs mt-1">
            Locations you add to your moments will map themselves here.
          </p>
        </div>
      ) : (
        <>
          <div className="mx-6 mt-4 aspect-[16/10] overflow-hidden rounded-2xl bg-gradient-to-br from-stone-100 via-amber-50 to-emerald-50 ring-1 ring-hairline">
            <div className="relative h-full w-full">
              {places.map((p, i) => (
                <span
                  key={i}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ top: p.top, left: p.left }}
                  title={`${p.name} (${p.count})`}
                >
                  <span className="block size-3 rounded-full bg-ember ring-4 ring-ember/20 animate-pulse-soft" />
                </span>
              ))}
            </div>
          </div>

          <ul className="mx-6 mt-6 space-y-2 pb-6">
            {places.map((p, i) => (
              <li
                key={p.name}
                className="flex items-center gap-4 rounded-2xl bg-paper p-4 ring-1 ring-hairline animate-fade-up"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="grid size-11 place-items-center rounded-xl bg-muted">
                  <MapPin className="size-5" />
                </div>
                <div className="flex-1">
                  <p className="text-[15px] font-semibold">{p.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{p.region}</p>
                </div>
                <span className="font-serif text-lg italic text-muted-foreground">{p.count}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

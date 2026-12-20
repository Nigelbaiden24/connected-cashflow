import { useState, useMemo, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, MapPin, X, Loader2, Crosshair } from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup, useMap, CircleMarker } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { priceText, type PricedOpportunity } from "@/components/opportunities/OpportunityPrice";
import { placeOf } from "@/lib/opportunityPlaces";

interface OpportunityProduct extends PricedOpportunity {
  id: string;
  title: string;
  short_description: string | null;
  location: string | null;
  country: string | null;
  thumbnail_url: string | null;
  analyst_rating: string | null;
}

interface OpportunityWorldMapProps<T extends OpportunityProduct> {
  opportunities: T[];
  onOpen: (opportunity: T) => void;
  /** Visitors who haven't signed in see blurred pictures. */
  locked?: boolean;
}

const RATING_COLOUR: Record<string, string> = { Gold: "text-amber-600", Silver: "text-slate-500", Bronze: "text-orange-700", Negative: "text-red-600" };
const ratingColor = (rating: string) => RATING_COLOUR[rating] ?? "text-slate-500";

// Haversine distance in km
function distanceKm(a: [number, number], b: [number, number]) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

// Build a custom branded marker icon
function buildIcon(color: string, count: number) {
  return L.divIcon({
    className: "fp-opp-marker",
    html: `<div style="
      position:relative;width:36px;height:36px;display:flex;align-items:center;justify-content:center;
      border-radius:50%;
      background:radial-gradient(circle at 35% 35%, ${color}, ${color}cc);
      box-shadow:0 0 16px ${color}80, 0 2px 8px rgba(0,0,0,0.5), inset 0 1px 2px rgba(255,255,255,0.3);
      border:2px solid rgba(255,255,255,0.5);color:white;font-weight:700;font-size:13px;font-family:ui-sans-serif,system-ui;">
      ${count}
      <span style="position:absolute;inset:-8px;border-radius:50%;background:${color}33;animation:fp-pulse 2.5s ease-out infinite;"></span>
    </div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

// Component to fly map to a location when search is set
function MapFlyTo({ position, zoom }: { position: [number, number] | null; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.flyTo(position, zoom, { duration: 1.4 });
  }, [position, zoom, map]);
  return null;
}

interface GeocodeResult {
  display_name: string;
  lat: string;
  lon: string;
}

/** The globe: every deal with a known place, on a satellite map. The page around it does the filtering. */
export function OpportunityWorldMap<T extends OpportunityProduct>({ opportunities, onOpen, locked }: OpportunityWorldMapProps<T>) {
  // Location search
  const [locationQuery, setLocationQuery] = useState("");
  const [searchedPoint, setSearchedPoint] = useState<[number, number] | null>(null);
  const [searchedLabel, setSearchedLabel] = useState<string>("");
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);
  const [radiusKm, setRadiusKm] = useState(50);

  // Pre-compute coordinates for each opportunity
  const geocoded = useMemo(() => {
    return opportunities
      .map(opp => { const p = placeOf(opp); return p && { opp, coords: p.point, level: p.level }; })
      .filter((x): x is NonNullable<typeof x> => !!x);
  }, [opportunities]);

  // Cluster nearby opportunities into single markers (within ~1.5° lat/lng grid)
  const clustered = useMemo(() => {
    const groups = new Map<string, { coords: [number, number]; opps: T[] }>();
    geocoded.forEach(({ opp, coords }) => {
      const key = `${Math.round(coords[0] * 2) / 2}_${Math.round(coords[1] * 2) / 2}`;
      const existing = groups.get(key);
      if (existing) {
        existing.opps.push(opp);
      } else {
        groups.set(key, { coords, opps: [opp] });
      }
    });
    return Array.from(groups.values());
  }, [geocoded]);

  // Nearby opportunities relative to searched point
  const nearbyOpportunities = useMemo(() => {
    if (!searchedPoint) return [];
    // A distance is only worth giving when the deal names a town.
    return geocoded
      .filter(x => x.level === "town")
      .map(({ opp, coords }) => ({ opp, coords, distance: distanceKm(searchedPoint, coords) }))
      .filter(x => x.distance <= radiusKm * 5) // show wider list, sorted
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 30);
  }, [geocoded, searchedPoint, radiusKm]);

  const handleLocationSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!locationQuery.trim()) return;
    setIsGeocoding(true);
    setGeocodeError(null);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(locationQuery)}`;
      const res = await fetch(url, { headers: { "Accept-Language": "en" } });
      const data: GeocodeResult[] = await res.json();
      if (data.length === 0) {
        setGeocodeError("No location found. Try a city, town or postcode.");
        return;
      }
      const point: [number, number] = [parseFloat(data[0].lat), parseFloat(data[0].lon)];
      setSearchedPoint(point);
      setSearchedLabel(data[0].display_name);
    } catch (err) {
      setGeocodeError("Search failed. Please try again.");
    } finally {
      setIsGeocoding(false);
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return;
    setIsGeocoding(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSearchedPoint([pos.coords.latitude, pos.coords.longitude]);
        setSearchedLabel("Your location");
        setIsGeocoding(false);
      },
      () => {
        setGeocodeError("Could not get your location.");
        setIsGeocoding(false);
      }
    );
  };

  const clearSearchedPoint = () => {
    setSearchedPoint(null);
    setSearchedLabel("");
    setLocationQuery("");
    setGeocodeError(null);
  };

  return (
    <div className="space-y-4">
      <style>{`@keyframes fp-pulse {0%{transform:scale(0.95);opacity:0.7}80%,100%{transform:scale(1.6);opacity:0}}`}</style>

      {/* Location Search Bar */}
      <form onSubmit={handleLocationSearch} className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
          <Input
            placeholder="Enter a town, city or postcode (e.g. Manchester, M1 1AA)…"
            value={locationQuery}
            onChange={(e) => setLocationQuery(e.target.value)}
            className="pl-10 bg-card/50 border-primary/30 focus-visible:ring-primary"
          />
        </div>
        <Select value={String(radiusKm)} onValueChange={(v) => setRadiusKm(Number(v))}>
          <SelectTrigger className="w-full sm:w-[140px] bg-card/50">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="10">Within 10 km</SelectItem>
            <SelectItem value="25">Within 25 km</SelectItem>
            <SelectItem value="50">Within 50 km</SelectItem>
            <SelectItem value="100">Within 100 km</SelectItem>
            <SelectItem value="500">Within 500 km</SelectItem>
          </SelectContent>
        </Select>
        <Button type="submit" disabled={isGeocoding} className="gap-1.5">
          {isGeocoding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          Find Nearby
        </Button>
        <Button type="button" variant="outline" onClick={useMyLocation} className="gap-1.5">
          <Crosshair className="h-4 w-4" /> Use My Location
        </Button>
        {searchedPoint && (
          <Button type="button" variant="ghost" onClick={clearSearchedPoint} className="gap-1.5">
            <X className="h-4 w-4" /> Clear
          </Button>
        )}
      </form>
      {geocodeError && <p className="text-xs text-destructive">{geocodeError}</p>}

      {/* Interactive Satellite Map */}
      <Card className="isolate overflow-hidden rounded-2xl border-border/30 shadow-2xl">
        <CardContent className="p-0">
          <div className="relative w-full" style={{ height: "560px" }}>
            <MapContainer
              center={[20, 0]}
              zoom={2}
              minZoom={2}
              maxZoom={19}
              scrollWheelZoom
              worldCopyJump
              style={{ height: "100%", width: "100%", background: "hsl(var(--background))" }}
            >
              {/* Esri World Imagery: deep zoom satellite — no API key required */}
              <TileLayer
                attribution='Tiles &copy; Esri, Maxar, Earthstar Geographics'
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                maxZoom={19}
              />
              {/* Place name labels overlay for context */}
              <TileLayer
                attribution='Labels &copy; Esri'
                url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                maxZoom={19}
              />

              <MapFlyTo position={searchedPoint} zoom={11} />

              {/* Searched location marker + radius */}
              {searchedPoint ? (
                <CircleMarker
                  center={searchedPoint}
                  radius={10}
                  pathOptions={{ color: "#3b82f6", fillColor: "#3b82f6", fillOpacity: 0.9, weight: 2 }}
                >
                  <Popup>
                    <div className="text-xs">
                      <p className="font-semibold mb-0.5">Searched location</p>
                      <p className="text-muted-foreground line-clamp-2">{searchedLabel}</p>
                    </div>
                  </Popup>
                </CircleMarker>
              ) : null}

              {/* Opportunity markers */}
              {clustered.map((cluster, idx) => {
                const color = "#3b82f6";
                return (
                  <Marker key={idx} position={cluster.coords} icon={buildIcon(color, cluster.opps.length)}>
                    <Popup minWidth={230} maxWidth={260}>
                      <div className="space-y-2 [&_p]:!m-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-sm">
                            {cluster.opps[0].location || cluster.opps[0].country}
                          </p>
                          <Badge variant="secondary" className="text-[10px]">{cluster.opps.length} listed</Badge>
                        </div>
                        <div className="max-h-56 overflow-y-auto space-y-1.5">
                          {cluster.opps.map((opp) => (
                            <button
                              key={opp.id}
                              onClick={() => onOpen(opp)}
                              className="w-full flex items-start gap-2 p-1.5 hover:bg-muted/40 rounded text-left"
                            >
                              <div className="w-9 h-9 rounded overflow-hidden bg-muted flex-shrink-0">
                                {opp.thumbnail_url ? (
                                  <img src={opp.thumbnail_url} alt="" className={`w-full h-full object-cover ${locked ? "scale-110 blur-sm" : ""}`} />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                                    <MapPin className="h-3 w-3" />
                                  </div>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold line-clamp-1">{opp.title}</p>
                                <p className="text-[10px] text-muted-foreground line-clamp-1">{opp.short_description}</p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-xs font-bold text-primary">{priceText(opp) ?? "Price not confirmed"}</span>
                                  {opp.analyst_rating && (
                                    <span className={`text-[9px] font-medium ${ratingColor(opp.analyst_rating)}`}>
                                      ★ {opp.analyst_rating.replace(/_/g, " ").toUpperCase()}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>
          </div>
        </CardContent>
      </Card>
      <p className="text-xs text-slate-500">{geocoded.length} of {opportunities.length} deals are on the globe. Where a deal names only a country, its pin sits in the middle of it.</p>

      {/* Nearby Opportunities Box */}
      {searchedPoint && (
        <Card className="border-primary/40 bg-gradient-to-br from-card to-primary/5 backdrop-blur-sm shadow-xl">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  Opportunities Near {searchedLabel.split(",")[0]}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {nearbyOpportunities.length === 0
                    ? "No deals with a named town in range. Try a wider distance."
                    : `${nearbyOpportunities.filter(o => o.distance <= radiusKm).length} within ${radiusKm} km · showing nearest ${nearbyOpportunities.length}`}
                </p>
              </div>
            </div>

            {nearbyOpportunities.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[420px] overflow-y-auto pr-1">
                {nearbyOpportunities.map(({ opp, distance }) => (
                  <button
                    key={opp.id}
                    onClick={() => onOpen(opp)}
                    className="flex items-start gap-2.5 p-2.5 rounded-lg border border-border/40 bg-card/60 hover:bg-card hover:border-primary/40 hover:shadow-md transition-all text-left group"
                  >
                    <div className="w-12 h-12 rounded-md overflow-hidden bg-muted flex-shrink-0 ring-1 ring-border/30">
                      {opp.thumbnail_url ? (
                        <img src={opp.thumbnail_url} alt="" className={`w-full h-full object-cover transition-transform ${locked ? "scale-110 blur-sm" : "group-hover:scale-105"}`} />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                          <MapPin className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold line-clamp-1 group-hover:text-primary transition-colors">{opp.title}</p>
                      <p className="text-[10px] text-muted-foreground line-clamp-1 mt-0.5">{opp.location || opp.country}</p>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-xs font-bold text-primary">{priceText(opp) ?? "Price not confirmed"}</span>
                        <Badge variant="outline" className="text-[9px] h-4 px-1.5">
                          {distance < 1 ? "<1 km" : `${Math.round(distance)} km`}
                        </Badge>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

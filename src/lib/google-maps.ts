import { buildGoogleMapsSearchUrl } from "@/lib/currency";
import type { TripPlan } from "@/types/trip";

interface GoogleGeocodeResult {
  status: string;
  results?: Array<{
    formatted_address?: string;
    geometry?: { location?: { lat: number; lng: number } };
  }>;
}

interface GooglePlacesTextSearchResult {
  status: string;
  results?: Array<{
    name?: string;
    place_id?: string;
    formatted_address?: string;
    rating?: number;
    price_level?: number;
    geometry?: { location?: { lat: number; lng: number } };
  }>;
}

function getServerMapsKey(): string | undefined {
  return (
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    undefined
  );
}

function mapGooglePriceLevel(level?: number): "$" | "$$" | "$$$" | "$$$$" | undefined {
  if (level === 1) return "$";
  if (level === 2) return "$$";
  if (level === 3) return "$$$";
  if (level === 4) return "$$$$";
  return undefined;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function lookupPlace(
  query: string,
  center: { lat: number; lng: number },
  apiKey: string
) {
  const params = new URLSearchParams({
    query,
    location: `${center.lat},${center.lng}`,
    radius: "25000",
    key: apiKey,
  });
  const data = await fetchJsonWithTimeout<GooglePlacesTextSearchResult>(
    `https://maps.googleapis.com/maps/api/place/textsearch/json?${params.toString()}`
  );
  if (!data || data.status !== "OK" || !data.results?.length) {
    return null;
  }
  const top = data.results[0];
  if (!top.geometry?.location) return null;
  return {
    lat: top.geometry.location.lat,
    lng: top.geometry.location.lng,
    address: top.formatted_address,
    rating: top.rating,
    priceLevel: mapGooglePriceLevel(top.price_level),
    placeId: top.place_id,
  };
}

export async function enrichTripWithGoogleMaps(plan: TripPlan): Promise<TripPlan> {
  const apiKey = getServerMapsKey();
  if (!apiKey) {
    return attachDefaultMapsUrls(plan);
  }

  let mapsEnriched = false;
  let center = { ...plan.center };

  // 1. Geocode destination center
  const geoParams = new URLSearchParams({
    address: `${plan.destination} ${plan.country}`.trim(),
    key: apiKey,
  });
  const geoData = await fetchJsonWithTimeout<GoogleGeocodeResult>(
    `https://maps.googleapis.com/maps/api/geocode/json?${geoParams.toString()}`
  );
  if (geoData?.status === "OK" && geoData.results?.[0]?.geometry?.location) {
    center = geoData.results[0].geometry.location;
    mapsEnriched = true;
  }

  // 2. Enrich top places & restaurants concurrently (bounded batch)
  const enrichedPlaces = await Promise.all(
    plan.placesToVisit.map(async (place) => {
      const hit = await lookupPlace(`${place.name} ${plan.destination}`, center, apiKey);
      if (!hit) {
        return {
          ...place,
          googleMapsUrl: buildGoogleMapsSearchUrl(
            `${place.name} ${plan.destination}`,
            place.lat,
            place.lng,
            place.placeId
          ),
        };
      }
      mapsEnriched = true;
      return {
        ...place,
        lat: hit.lat,
        lng: hit.lng,
        address: hit.address ?? place.address,
        rating: hit.rating ?? place.rating,
        placeId: hit.placeId ?? place.placeId,
        googleMapsUrl: buildGoogleMapsSearchUrl(
          place.name,
          hit.lat,
          hit.lng,
          hit.placeId
        ),
      };
    })
  );

  const enrichedRestaurants = await Promise.all(
    plan.restaurants.map(async (rest) => {
      const hit = await lookupPlace(`${rest.name} ${plan.destination}`, center, apiKey);
      if (!hit) {
        return {
          ...rest,
          googleMapsUrl: buildGoogleMapsSearchUrl(
            `${rest.name} ${plan.destination}`,
            rest.lat,
            rest.lng,
            rest.placeId
          ),
        };
      }
      mapsEnriched = true;
      return {
        ...rest,
        lat: hit.lat,
        lng: hit.lng,
        address: hit.address ?? rest.address,
        rating: hit.rating ?? rest.rating,
        priceLevel: hit.priceLevel ?? rest.priceLevel,
        placeId: hit.placeId ?? rest.placeId,
        googleMapsUrl: buildGoogleMapsSearchUrl(rest.name, hit.lat, hit.lng, hit.placeId),
      };
    })
  );

  // Build quick lookup from enriched places/restaurants so itinerary stops share exact coordinates
  const knownLookup = new Map<
    string,
    { lat: number; lng: number; address: string; placeId?: string; googleMapsUrl?: string }
  >();
  for (const item of [...enrichedPlaces, ...enrichedRestaurants]) {
    knownLookup.set(item.name.toLowerCase(), item);
  }

  const enrichedItinerary = plan.itinerary.map((day) => ({
    ...day,
    activities: day.activities.map((act) => {
      const match = knownLookup.get(act.placeName.toLowerCase());
      if (match) {
        return {
          ...act,
          lat: match.lat,
          lng: match.lng,
          address: match.address || act.address,
          placeId: match.placeId ?? act.placeId,
          googleMapsUrl:
            match.googleMapsUrl ??
            buildGoogleMapsSearchUrl(act.placeName, match.lat, match.lng, match.placeId),
        };
      }
      return {
        ...act,
        googleMapsUrl: buildGoogleMapsSearchUrl(
          `${act.placeName} ${plan.destination}`,
          act.lat,
          act.lng,
          act.placeId
        ),
      };
    }),
  }));

  return {
    ...plan,
    center,
    placesToVisit: enrichedPlaces,
    restaurants: enrichedRestaurants,
    itinerary: enrichedItinerary,
    mapsEnriched,
  };
}

export function attachDefaultMapsUrls(plan: TripPlan): TripPlan {
  return {
    ...plan,
    placesToVisit: plan.placesToVisit.map((p) => ({
      ...p,
      googleMapsUrl:
        p.googleMapsUrl ??
        buildGoogleMapsSearchUrl(`${p.name} ${plan.destination}`, p.lat, p.lng, p.placeId),
    })),
    restaurants: plan.restaurants.map((r) => ({
      ...r,
      googleMapsUrl:
        r.googleMapsUrl ??
        buildGoogleMapsSearchUrl(`${r.name} ${plan.destination}`, r.lat, r.lng, r.placeId),
    })),
    itinerary: plan.itinerary.map((day) => ({
      ...day,
      activities: day.activities.map((a) => ({
        ...a,
        googleMapsUrl:
          a.googleMapsUrl ??
          buildGoogleMapsSearchUrl(
            `${a.placeName} ${plan.destination}`,
            a.lat,
            a.lng,
            a.placeId
          ),
      })),
    })),
  };
}

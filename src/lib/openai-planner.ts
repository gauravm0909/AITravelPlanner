import OpenAI from "openai";
import { inferBudgetTier } from "@/lib/currency";
import { generateFallbackTrip } from "@/lib/fallback-planner";
import type {
  BudgetBreakdown,
  ItineraryDay,
  PlaceItem,
  TripPlan,
  TripRequest,
} from "@/types/trip";

interface RawOpenAITrip {
  destination?: string;
  country?: string;
  tagline?: string;
  center?: { lat?: number; lng?: number };
  bestTimeToVisit?: string;
  localTips?: string[];
  budgetBreakdown?: Partial<BudgetBreakdown>;
  placesToVisit?: Array<Partial<PlaceItem>>;
  restaurants?: Array<Partial<PlaceItem>>;
  itinerary?: Array<{
    day?: number;
    title?: string;
    summary?: string;
    estimatedDailyCost?: number;
    activities?: Array<{
      timeSlot?: string;
      period?: "morning" | "afternoon" | "evening";
      title?: string;
      type?: "sightseeing" | "dining" | "transit" | "experience";
      placeName?: string;
      description?: string;
      address?: string;
      lat?: number;
      lng?: number;
      estimatedCost?: number;
      duration?: string;
      tips?: string;
    }>;
  }>;
}

function numOr(val: unknown, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function normalizePriceLevel(val: unknown): "$" | "$$" | "$$$" | "$$$$" {
  if (val === "$" || val === "$$" || val === "$$$" || val === "$$$$") {
    return val;
  }
  return "$$";
}

function normalizeTripResponse(raw: RawOpenAITrip, req: TripRequest): TripPlan {
  const now = new Date().toISOString();
  const budgetTier = inferBudgetTier(req.budget, req.days, req.travelers, req.currency);

  const centerLat = numOr(raw.center?.lat, 35.6762);
  const centerLng = numOr(raw.center?.lng, 139.6503);

  const rawBd = raw.budgetBreakdown ?? {};
  const accommodation = Math.max(0, Math.round(numOr(rawBd.accommodation, req.budget * 0.4)));
  const food = Math.max(0, Math.round(numOr(rawBd.food, req.budget * 0.25)));
  const activities = Math.max(0, Math.round(numOr(rawBd.activities, req.budget * 0.18)));
  const localTransit = Math.max(0, Math.round(numOr(rawBd.localTransit, req.budget * 0.08)));
  const buffer = Math.max(
    0,
    Math.round(numOr(rawBd.buffer, Math.max(0, req.budget - accommodation - food - activities - localTransit)))
  );
  const total = accommodation + food + activities + localTransit + buffer;

  const placesToVisit: PlaceItem[] = (raw.placesToVisit ?? []).map((p, idx) => ({
    id: `place-${idx + 1}`,
    name: p.name?.trim() || `Landmark ${idx + 1}`,
    category:
      p.category === "neighborhood" || p.category === "activity"
        ? p.category
        : "attraction",
    description: p.description?.trim() || "Must-visit local attraction.",
    address: p.address?.trim() || req.destination,
    lat: numOr(p.lat, centerLat + (idx - 2) * 0.005),
    lng: numOr(p.lng, centerLng + (idx - 2) * 0.005),
    estimatedCost: Math.max(0, Math.round(numOr(p.estimatedCost, 0))),
    rating: Math.min(5, Math.max(3.5, Number(numOr(p.rating, 4.6).toFixed(1)))),
    recommendedDuration: p.recommendedDuration?.trim() || "2 hours",
    bestTimeToVisit: p.bestTimeToVisit?.trim() || "Morning",
  }));

  const restaurants: PlaceItem[] = (raw.restaurants ?? []).map((r, idx) => ({
    id: `rest-${idx + 1}`,
    name: r.name?.trim() || `Local Eatery ${idx + 1}`,
    category: r.category === "cafe" ? "cafe" : "restaurant",
    cuisine: r.cuisine?.trim() || "Local Cuisine",
    description: r.description?.trim() || "Recommended local dining spot.",
    address: r.address?.trim() || req.destination,
    lat: numOr(r.lat, centerLat + (idx - 1) * 0.004),
    lng: numOr(r.lng, centerLng - (idx - 1) * 0.004),
    estimatedCost: Math.max(0, Math.round(numOr(r.estimatedCost, 20))),
    rating: Math.min(5, Math.max(3.5, Number(numOr(r.rating, 4.6).toFixed(1)))),
    priceLevel: normalizePriceLevel(r.priceLevel),
  }));

  const itinerary: ItineraryDay[] = (raw.itinerary ?? [])
    .slice(0, req.days)
    .map((day, dIdx) => {
      const dayNum = numOr(day.day, dIdx + 1);
      const dayActs: ItineraryDay["activities"] = (day.activities ?? []).map(
        (act, aIdx) => {
          const period: "morning" | "afternoon" | "evening" =
            act.period === "afternoon" || act.period === "evening"
              ? act.period
              : "morning";
          const type: "sightseeing" | "dining" | "transit" | "experience" =
            act.type === "dining" ||
            act.type === "transit" ||
            act.type === "experience"
              ? act.type
              : "sightseeing";

          return {
            id: `d${dayNum}-a${aIdx + 1}`,
            timeSlot: act.timeSlot?.trim() || "10:00 AM",
            period,
            title:
              act.title?.trim() || act.placeName?.trim() || `Stop ${aIdx + 1}`,
            type,
            placeName:
              act.placeName?.trim() || act.title?.trim() || `Stop ${aIdx + 1}`,
            description: act.description?.trim() || "",
            address: act.address?.trim() || req.destination,
            lat: numOr(act.lat, centerLat),
            lng: numOr(act.lng, centerLng),
            estimatedCost: Math.max(0, Math.round(numOr(act.estimatedCost, 0))),
            duration: act.duration?.trim() || "1.5 hours",
            tips: act.tips?.trim() || undefined,
          };
        }
      );

      const actSum = dayActs.reduce((acc, a) => acc + a.estimatedCost, 0);
      return {
        day: dayNum,
        title: day.title?.trim() || `Day ${dayNum} in ${req.destination}`,
        summary: day.summary?.trim() || "",
        estimatedDailyCost: Math.max(
          actSum,
          Math.round(numOr(day.estimatedDailyCost, actSum + accommodation / req.days))
        ),
        activities: dayActs,
      };
    });

  // Fallback safeguard if OpenAI returned fewer days than requested
  if (itinerary.length === 0 || placesToVisit.length === 0 || restaurants.length === 0) {
    return generateFallbackTrip(req);
  }

  return {
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    destination: raw.destination?.trim() || req.destination.split(",")[0].trim(),
    country: raw.country?.trim() || "",
    tagline: raw.tagline?.trim() || `Custom ${req.days}-day trip to ${req.destination}`,
    days: req.days,
    travelers: req.travelers,
    currency: req.currency,
    budget: req.budget,
    budgetTier,
    pace: req.pace,
    interests: req.interests,
    center: { lat: centerLat, lng: centerLng },
    bestTimeToVisit: raw.bestTimeToVisit?.trim() || "Spring and Autumn",
    localTips: (raw.localTips ?? []).filter(Boolean).slice(0, 5),
    budgetBreakdown: {
      accommodation,
      food,
      activities,
      localTransit,
      buffer,
      total,
    },
    placesToVisit,
    restaurants,
    itinerary,
    generationSource: "openai",
    mapsEnriched: false,
  };
}

export async function generateTripWithOpenAI(req: TripRequest): Promise<TripPlan> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return generateFallbackTrip(req);
  }

  const client = new OpenAI({ apiKey });
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  const interestsText = req.interests.length
    ? req.interests.join(", ")
    : "Culture, Local Food, Iconic Landmarks";

  const systemPrompt = `You are an expert travel planner and local concierge. Generate accurate, realistic, well-paced travel plans with real venues, realistic addresses, and accurate geographic coordinates (latitude/longitude) calibrated strictly to the user's total budget, currency, traveler count, and pace.
Respond ONLY with a valid JSON object matching the exact schema requested.`;

  const userPrompt = `Create a complete ${req.days}-day trip itinerary for ${req.destination} for ${req.travelers} traveler(s) with a total budget of ${req.budget} ${req.currency}.
Travel pace: ${req.pace} (${req.pace === "relaxed" ? "3 stops/day" : req.pace === "packed" ? "5 stops/day" : "4 stops/day"}).
Interests: ${interestsText}.

Return JSON with this exact structure:
{
  "destination": "City Name",
  "country": "Country Name",
  "tagline": "Short vivid 1-sentence trip tagline",
  "center": { "lat": number, "lng": number },
  "bestTimeToVisit": "Best season/months and why",
  "localTips": ["tip 1", "tip 2", "tip 3"],
  "budgetBreakdown": {
    "accommodation": number,
    "food": number,
    "activities": number,
    "localTransit": number,
    "buffer": number,
    "total": number
  },
  "placesToVisit": [
    {
      "name": "Real Place Name",
      "category": "attraction" | "neighborhood" | "activity",
      "description": "2-sentence description",
      "address": "Real street address",
      "lat": number,
      "lng": number,
      "estimatedCost": number,
      "rating": number,
      "recommendedDuration": "e.g. 2 hours",
      "bestTimeToVisit": "e.g. Early morning"
    }
  ],
  "restaurants": [
    {
      "name": "Real Restaurant or Cafe Name",
      "category": "restaurant" | "cafe",
      "cuisine": "e.g. Local Street Food",
      "description": "1-2 sentence description",
      "address": "Real street address",
      "lat": number,
      "lng": number,
      "estimatedCost": number,
      "rating": number,
      "priceLevel": "$" | "$$" | "$$$" | "$$$$"
    }
  ],
  "itinerary": [
    {
      "day": 1,
      "title": "Short day theme",
      "summary": "1-sentence day overview",
      "estimatedDailyCost": number,
      "activities": [
        {
          "timeSlot": "09:00 AM",
          "period": "morning" | "afternoon" | "evening",
          "title": "Activity headline",
          "type": "sightseeing" | "dining" | "transit" | "experience",
          "placeName": "Exact venue name matching placesToVisit or restaurants when applicable",
          "description": "What to do/order/see",
          "address": "Street address",
          "lat": number,
          "lng": number,
          "estimatedCost": number,
          "duration": "e.g. 1.5 hours",
          "tips": "Optional practical insider tip"
        }
      ]
    }
  ]
}

Include 5-7 placesToVisit, 4-6 restaurants/cafes, and all ${req.days} days in itinerary. All monetary values must be in ${req.currency} and cover ${req.travelers} traveler(s). Ensure budgetBreakdown sums closely to ${req.budget} ${req.currency}.`;

  try {
    const completion = await client.chat.completions.create({
      model,
      temperature: 0.7,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      return generateFallbackTrip(req);
    }

    const parsed = JSON.parse(content) as RawOpenAITrip;
    return normalizeTripResponse(parsed, req);
  } catch (err) {
    console.error("[openai-planner] Falling back due to OpenAI error:", err);
    return generateFallbackTrip(req);
  }
}

export type CurrencyCode = "USD" | "EUR" | "GBP" | "INR" | "JPY";

export type BudgetTier = "shoestring" | "moderate" | "luxury";

export type TravelPace = "relaxed" | "balanced" | "packed";

export interface TripRequest {
  destination: string;
  days: number;
  budget: number;
  currency: CurrencyCode;
  travelers: number;
  pace: TravelPace;
  interests: string[];
}

export interface PlaceItem {
  id: string;
  name: string;
  category: "attraction" | "restaurant" | "cafe" | "neighborhood" | "activity";
  description: string;
  address: string;
  lat: number;
  lng: number;
  estimatedCost: number;
  rating: number;
  priceLevel?: "$" | "$$" | "$$$" | "$$$$";
  cuisine?: string;
  recommendedDuration?: string;
  bestTimeToVisit?: string;
  placeId?: string;
  googleMapsUrl?: string;
}

export interface ItineraryActivity {
  id: string;
  timeSlot: string;
  period: "morning" | "afternoon" | "evening";
  title: string;
  type: "sightseeing" | "dining" | "transit" | "experience";
  placeName: string;
  description: string;
  address: string;
  lat: number;
  lng: number;
  estimatedCost: number;
  duration: string;
  tips?: string;
  placeId?: string;
  googleMapsUrl?: string;
}

export interface ItineraryDay {
  day: number;
  title: string;
  summary: string;
  estimatedDailyCost: number;
  activities: ItineraryActivity[];
}

export interface BudgetBreakdown {
  accommodation: number;
  food: number;
  activities: number;
  localTransit: number;
  buffer: number;
  total: number;
}

export interface TripPlan {
  id: string;
  createdAt: string;
  updatedAt: string;
  destination: string;
  country: string;
  tagline: string;
  days: number;
  travelers: number;
  currency: CurrencyCode;
  budget: number;
  budgetTier: BudgetTier;
  pace: TravelPace;
  interests: string[];
  center: {
    lat: number;
    lng: number;
  };
  bestTimeToVisit: string;
  localTips: string[];
  budgetBreakdown: BudgetBreakdown;
  placesToVisit: PlaceItem[];
  restaurants: PlaceItem[];
  itinerary: ItineraryDay[];
  generationSource: "openai" | "curated-fallback";
  mapsEnriched: boolean;
  notes?: string;
}

export interface MapMarkerPoint {
  id: string;
  label: string;
  title: string;
  subtitle?: string;
  category: "attraction" | "restaurant" | "itinerary";
  lat: number;
  lng: number;
  day?: number;
  order?: number;
  address?: string;
  estimatedCost?: number;
  rating?: number;
  googleMapsUrl?: string;
}

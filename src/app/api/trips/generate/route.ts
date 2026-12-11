import { NextResponse } from "next/server";
import { enrichTripWithGoogleMaps } from "@/lib/google-maps";
import { generateTripWithOpenAI } from "@/lib/openai-planner";
import type { CurrencyCode, TravelPace, TripRequest } from "@/types/trip";

const VALID_CURRENCIES: CurrencyCode[] = ["USD", "EUR", "GBP", "INR", "JPY"];
const VALID_PACES: TravelPace[] = ["relaxed", "balanced", "packed"];

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<TripRequest>;
    const destination = String(body.destination ?? "").trim();

    if (!destination || destination.length < 2) {
      return NextResponse.json(
        { error: "Please enter a valid destination city or country." },
        { status: 400 }
      );
    }

    const days = Math.min(14, Math.max(1, Math.round(Number(body.days) || 4)));
    const travelers = Math.min(10, Math.max(1, Math.round(Number(body.travelers) || 2)));
    const budget = Math.max(50, Math.round(Number(body.budget) || 1500));
    const currency: CurrencyCode = VALID_CURRENCIES.includes(
      body.currency as CurrencyCode
    )
      ? (body.currency as CurrencyCode)
      : "USD";
    const pace: TravelPace = VALID_PACES.includes(body.pace as TravelPace)
      ? (body.pace as TravelPace)
      : "balanced";
    const interests = Array.isArray(body.interests)
      ? body.interests.map((item) => String(item).trim()).filter(Boolean).slice(0, 8)
      : [];

    const reqPayload: TripRequest = {
      destination,
      days,
      budget,
      currency,
      travelers,
      pace,
      interests,
    };

    const generated = await generateTripWithOpenAI(reqPayload);
    const enriched = await enrichTripWithGoogleMaps(generated);

    return NextResponse.json({ trip: enriched });
  } catch (err) {
    console.error("[api/trips/generate] Error:", err);
    return NextResponse.json(
      { error: "Unable to generate trip itinerary. Please try again." },
      { status: 500 }
    );
  }
}

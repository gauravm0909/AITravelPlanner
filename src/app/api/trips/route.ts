import { NextResponse } from "next/server";
import { readSavedTrips, saveTrip } from "@/lib/trip-storage";
import type { TripPlan } from "@/types/trip";

export async function GET() {
  const trips = await readSavedTrips();
  return NextResponse.json({ trips });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { trip?: TripPlan };
    if (!body.trip || !body.trip.id || !body.trip.destination) {
      return NextResponse.json(
        { error: "Invalid trip payload." },
        { status: 400 }
      );
    }
    const saved = await saveTrip(body.trip);
    return NextResponse.json({ trip: saved }, { status: 201 });
  } catch (err) {
    console.error("[api/trips] Save error:", err);
    return NextResponse.json(
      { error: "Failed to save trip." },
      { status: 500 }
    );
  }
}

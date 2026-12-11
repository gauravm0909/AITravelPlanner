import { NextResponse } from "next/server";
import {
  deleteSavedTrip,
  getSavedTripById,
  updateSavedTrip,
} from "@/lib/trip-storage";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const trip = await getSavedTripById(id);
  if (!trip) {
    return NextResponse.json({ error: "Trip not found." }, { status: 404 });
  }
  return NextResponse.json({ trip });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = (await request.json()) as { notes?: string; tagline?: string };
    const updated = await updateSavedTrip(id, {
      ...(typeof body.notes === "string" ? { notes: body.notes } : {}),
      ...(typeof body.tagline === "string" ? { tagline: body.tagline } : {}),
    });
    if (!updated) {
      return NextResponse.json({ error: "Trip not found." }, { status: 404 });
    }
    return NextResponse.json({ trip: updated });
  } catch (err) {
    console.error("[api/trips/[id]] PATCH error:", err);
    return NextResponse.json(
      { error: "Failed to update trip." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const deleted = await deleteSavedTrip(id);
  if (!deleted) {
    return NextResponse.json({ error: "Trip not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

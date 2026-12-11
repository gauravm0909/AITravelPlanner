import { promises as fs } from "node:fs";
import path from "node:path";
import type { TripPlan } from "@/types/trip";

const DATA_DIR = path.join(process.cwd(), "data");
const TRIPS_FILE = path.join(DATA_DIR, "trips.json");

async function ensureStore(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(TRIPS_FILE);
  } catch {
    await fs.writeFile(TRIPS_FILE, "[]", "utf-8");
  }
}

export async function readSavedTrips(): Promise<TripPlan[]> {
  try {
    await ensureStore();
    const raw = await fs.readFile(TRIPS_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as TripPlan[]).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch (err) {
    console.error("[trip-storage] Failed to read trips:", err);
    return [];
  }
}

async function writeSavedTrips(trips: TripPlan[]): Promise<void> {
  await ensureStore();
  const tmpFile = `${TRIPS_FILE}.${Date.now()}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(trips, null, 2), "utf-8");
  await fs.rename(tmpFile, TRIPS_FILE);
}

export async function saveTrip(trip: TripPlan): Promise<TripPlan> {
  const existing = await readSavedTrips();
  const now = new Date().toISOString();
  const normalized: TripPlan = {
    ...trip,
    createdAt: trip.createdAt || now,
    updatedAt: now,
  };
  const index = existing.findIndex((t) => t.id === normalized.id);
  if (index >= 0) {
    existing[index] = normalized;
  } else {
    existing.unshift(normalized);
  }
  await writeSavedTrips(existing);
  return normalized;
}

export async function getSavedTripById(id: string): Promise<TripPlan | null> {
  const existing = await readSavedTrips();
  return existing.find((t) => t.id === id) ?? null;
}

export async function updateSavedTrip(
  id: string,
  patch: Partial<Pick<TripPlan, "notes" | "tagline" | "itinerary">>
): Promise<TripPlan | null> {
  const existing = await readSavedTrips();
  const index = existing.findIndex((t) => t.id === id);
  if (index < 0) return null;
  const updated: TripPlan = {
    ...existing[index],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  existing[index] = updated;
  await writeSavedTrips(existing);
  return updated;
}

export async function deleteSavedTrip(id: string): Promise<boolean> {
  const existing = await readSavedTrips();
  const filtered = existing.filter((t) => t.id !== id);
  if (filtered.length === existing.length) return false;
  await writeSavedTrips(filtered);
  return true;
}

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Compass,
  FolderHeart,
  MapPin,
  Plus,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { PlannerForm } from "@/components/PlannerForm";
import { SavedTripsDrawer } from "@/components/SavedTripsDrawer";
import { TripWorkspace } from "@/components/TripWorkspace";
import type { TripPlan, TripRequest } from "@/types/trip";

interface HealthStatus {
  openaiConfigured: boolean;
  googleMapsClientConfigured: boolean;
}

const LOCAL_STORAGE_KEY = "ai-travel-planner:saved-trips:v1";

export function TravelPlannerApp() {
  const [activeTrip, setActiveTrip] = useState<TripPlan | null>(null);
  const [savedTrips, setSavedTrips] = useState<TripPlan[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showPlannerForm, setShowPlannerForm] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const [tripsRes, healthRes] = await Promise.all([
          fetch("/api/trips", { cache: "no-store" }),
          fetch("/api/health", { cache: "no-store" }),
        ]);

        if (active && healthRes.ok) {
          const hData = (await healthRes.json()) as HealthStatus;
          setHealth(hData);
        }

        if (active && tripsRes.ok) {
          const tData = (await tripsRes.json()) as { trips?: TripPlan[] };
          const serverTrips = tData.trips ?? [];
          if (serverTrips.length > 0) {
            setSavedTrips(serverTrips);
            try {
              localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(serverTrips));
            } catch {
              // ignore storage quota
            }
            return;
          }
        }
      } catch {
        // Fallback to localStorage below
      }

      if (!active) return;
      try {
        const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (raw) {
          const local = JSON.parse(raw) as TripPlan[];
          if (Array.isArray(local)) {
            setSavedTrips(local);
          }
        }
      } catch {
        // ignore invalid local cache
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const persistLocalMirror = (trips: TripPlan[]) => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(trips));
    } catch {
      // ignore storage errors
    }
  };

  const handleGenerate = async (request: TripRequest) => {
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/trips/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const data = (await res.json()) as { trip?: TripPlan; error?: string };
      if (!res.ok || !data.trip) {
        throw new Error(data.error || "Failed to generate trip.");
      }
      setActiveTrip(data.trip);
      setShowPlannerForm(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Something went wrong generating your trip."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveTrip = async (tripToSave: TripPlan) => {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trip: tripToSave }),
      });

      let persisted = tripToSave;
      if (res.ok) {
        const data = (await res.json()) as { trip?: TripPlan };
        if (data.trip) persisted = data.trip;
      }

      setSavedTrips((prev) => {
        const idx = prev.findIndex((t) => t.id === persisted.id);
        const next =
          idx >= 0
            ? prev.map((t) => (t.id === persisted.id ? persisted : t))
            : [persisted, ...prev];
        persistLocalMirror(next);
        return next;
      });
      setActiveTrip(persisted);
    } catch {
      setErrorMessage("Could not save trip to server; kept in browser storage.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateNotes = async (tripId: string, notes: string) => {
    if (!activeTrip) return;
    const updatedTrip: TripPlan = {
      ...activeTrip,
      notes,
      updatedAt: new Date().toISOString(),
    };
    setActiveTrip(updatedTrip);

    const alreadySaved = savedTrips.some((t) => t.id === tripId);
    if (alreadySaved) {
      try {
        await fetch(`/api/trips/${encodeURIComponent(tripId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notes }),
        });
      } catch {
        // ignore network error; still update local list
      }
      setSavedTrips((prev) => {
        const next = prev.map((t) => (t.id === tripId ? updatedTrip : t));
        persistLocalMirror(next);
        return next;
      });
    } else {
      await handleSaveTrip(updatedTrip);
    }
  };

  const handleDeleteTrip = async (id: string) => {
    try {
      await fetch(`/api/trips/${encodeURIComponent(id)}`, { method: "DELETE" });
    } catch {
      // ignore if offline
    }
    setSavedTrips((prev) => {
      const next = prev.filter((t) => t.id !== id);
      persistLocalMirror(next);
      return next;
    });
  };

  const isCurrentTripSaved = useMemo(
    () => Boolean(activeTrip && savedTrips.some((t) => t.id === activeTrip.id)),
    [activeTrip, savedTrips]
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-xs">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 leading-none">
                Atlas AI Travel Planner
              </h1>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Next.js • OpenAI • Google Maps
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {health && (
              <div className="hidden md:flex items-center gap-1.5 text-[11px] font-medium">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 border ${
                    health.openaiConfigured
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-slate-100 text-slate-600"
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  {health.openaiConfigured ? "OpenAI Live" : "Smart Demo AI"}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 border ${
                    health.googleMapsClientConfigured
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-slate-100 text-slate-600"
                  }`}
                >
                  <MapPin className="h-3 w-3" />
                  {health.googleMapsClientConfigured
                    ? "Google Maps Live"
                    : "Pin Map Mode"}
                </span>
              </div>
            )}

            {activeTrip && (
              <button
                type="button"
                onClick={() => setShowPlannerForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
              >
                {showPlannerForm ? (
                  <>
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Hide Planner
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    Plan New Trip
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 cursor-pointer"
            >
              <FolderHeart className="h-4 w-4 text-teal-400" />
              <span>Saved</span>
              <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[11px]">
                {savedTrips.length}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 space-y-8">
        {!activeTrip && (
          <div className="mx-auto max-w-3xl text-center space-y-3 pt-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Budget & Route Planning
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Plan your complete trip in seconds.
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Pick a destination and total budget to generate curated places to visit,
              local restaurants, a mapped day-by-day itinerary, and save your favorite trips for later.
            </p>
          </div>
        )}

        {errorMessage && (
          <div className="mx-auto max-w-3xl rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
            {errorMessage}
          </div>
        )}

        {showPlannerForm && (
          <div className={activeTrip ? "" : "mx-auto max-w-3xl"}>
            <PlannerForm
              initialRequest={
                activeTrip
                  ? {
                      destination: activeTrip.destination,
                      days: activeTrip.days,
                      budget: activeTrip.budget,
                      currency: activeTrip.currency,
                      travelers: activeTrip.travelers,
                      pace: activeTrip.pace,
                      interests: activeTrip.interests,
                    }
                  : undefined
              }
              isGenerating={isGenerating}
              onGenerate={handleGenerate}
            />
          </div>
        )}

        {!activeTrip && savedTrips.length > 0 && (
          <div className="mx-auto max-w-3xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                <Bookmark className="h-4 w-4 text-teal-600" />
                Recently Saved Trips
              </h3>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                View all ({savedTrips.length})
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {savedTrips.slice(0, 2).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTrip(t);
                    setShowPlannerForm(false);
                  }}
                  className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-teal-400 hover:shadow-xs cursor-pointer"
                >
                  <div className="text-sm font-bold text-slate-900">
                    {t.destination}
                    {t.country ? `, ${t.country}` : ""}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 line-clamp-1">
                    {t.tagline}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTrip && (
          <TripWorkspace
            trip={activeTrip}
            isSaved={isCurrentTripSaved}
            isSaving={isSaving}
            onSaveTrip={handleSaveTrip}
            onUpdateNotes={handleUpdateNotes}
          />
        )}
      </main>

      <SavedTripsDrawer
        open={drawerOpen}
        trips={savedTrips}
        activeTripId={activeTrip?.id}
        onClose={() => setDrawerOpen(false)}
        onSelectTrip={(trip) => {
          setActiveTrip(trip);
          setShowPlannerForm(false);
        }}
        onDeleteTrip={handleDeleteTrip}
      />
    </div>
  );
}

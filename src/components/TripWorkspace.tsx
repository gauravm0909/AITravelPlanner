"use client";

import { useMemo, useState } from "react";
import {
  Bookmark,
  BookmarkCheck,
  Calendar,
  Clock,
  Compass,
  Download,
  ExternalLink,
  Lightbulb,
  MapPin,
  PiggyBank,
  Sparkles,
  Star,
  Users,
  Utensils,
} from "lucide-react";
import { TripMap } from "@/components/TripMap";
import { buildGoogleMapsSearchUrl, formatMoney } from "@/lib/currency";
import type { MapMarkerPoint, TripPlan } from "@/types/trip";

type WorkspaceTab = "itinerary" | "places" | "restaurants" | "budget";

interface TripWorkspaceProps {
  trip: TripPlan;
  isSaved: boolean;
  isSaving: boolean;
  onSaveTrip: (trip: TripPlan) => Promise<void>;
  onUpdateNotes: (tripId: string, notes: string) => Promise<void>;
}

const PERIOD_BADGE: Record<"morning" | "afternoon" | "evening", string> = {
  morning: "bg-amber-50 text-amber-700 border-amber-200",
  afternoon: "bg-sky-50 text-sky-700 border-sky-200",
  evening: "bg-indigo-50 text-indigo-700 border-indigo-200",
};

export function TripWorkspace({
  trip,
  isSaved,
  isSaving,
  onSaveTrip,
  onUpdateNotes,
}: TripWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("itinerary");
  const [activeDay, setActiveDay] = useState<number>(1);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<string>(trip.notes ?? "");
  const [notesSavedToast, setNotesSavedToast] = useState(false);

  // Reset selected day/notes when a different trip loads
  const [trackedTripId, setTrackedTripId] = useState(trip.id);
  if (trackedTripId !== trip.id) {
    setTrackedTripId(trip.id);
    setActiveDay(1);
    setSelectedMarkerId(null);
    setNotesDraft(trip.notes ?? "");
  }

  const currentDayPlan = useMemo(
    () => trip.itinerary.find((d) => d.day === activeDay) ?? trip.itinerary[0],
    [trip.itinerary, activeDay]
  );

  const mapMarkers: MapMarkerPoint[] = useMemo(() => {
    if (activeTab === "places") {
      return trip.placesToVisit.map((place, idx) => ({
        id: place.id,
        label: String(idx + 1),
        title: place.name,
        subtitle: place.recommendedDuration
          ? `${place.category} • ${place.recommendedDuration}`
          : place.category,
        category: "attraction",
        lat: place.lat,
        lng: place.lng,
        address: place.address,
        estimatedCost: place.estimatedCost,
        rating: place.rating,
        googleMapsUrl: place.googleMapsUrl,
      }));
    }

    if (activeTab === "restaurants") {
      return trip.restaurants.map((rest, idx) => ({
        id: rest.id,
        label: String(idx + 1),
        title: rest.name,
        subtitle: [rest.cuisine, rest.priceLevel].filter(Boolean).join(" • "),
        category: "restaurant",
        lat: rest.lat,
        lng: rest.lng,
        address: rest.address,
        estimatedCost: rest.estimatedCost,
        rating: rest.rating,
        googleMapsUrl: rest.googleMapsUrl,
      }));
    }

    // Itinerary or Budget tab -> show active day's route stops
    if (currentDayPlan) {
      return currentDayPlan.activities.map((act, idx) => ({
        id: act.id,
        label: String(idx + 1),
        title: act.placeName,
        subtitle: `${act.timeSlot} • ${act.title}`,
        category: act.type === "dining" ? "restaurant" : "itinerary",
        lat: act.lat,
        lng: act.lng,
        day: currentDayPlan.day,
        order: idx + 1,
        address: act.address,
        estimatedCost: act.estimatedCost,
        googleMapsUrl: act.googleMapsUrl,
      }));
    }

    return [];
  }, [activeTab, trip.placesToVisit, trip.restaurants, currentDayPlan]);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(trip, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${trip.destination.toLowerCase().replace(/\s+/g, "-")}-${trip.days}d-trip.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveNotes = async () => {
    await onUpdateNotes(trip.id, notesDraft);
    setNotesSavedToast(true);
    setTimeout(() => setNotesSavedToast(false), 2000);
  };

  const budgetSegments = [
    {
      label: "Accommodation",
      amount: trip.budgetBreakdown.accommodation,
      color: "bg-teal-600",
    },
    {
      label: "Food & Dining",
      amount: trip.budgetBreakdown.food,
      color: "bg-orange-500",
    },
    {
      label: "Activities & Tickets",
      amount: trip.budgetBreakdown.activities,
      color: "bg-blue-600",
    },
    {
      label: "Local Transit",
      amount: trip.budgetBreakdown.localTransit,
      color: "bg-violet-500",
    },
    {
      label: "Buffer & Extras",
      amount: trip.budgetBreakdown.buffer,
      color: "bg-slate-400",
    },
  ];

  return (
    <section className="space-y-6">
      {/* Trip Hero Banner */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 border border-teal-200">
                <Sparkles className="h-3.5 w-3.5" />
                {trip.generationSource === "openai"
                  ? "Generated with OpenAI"
                  : "Curated Smart Itinerary"}
              </span>
              {trip.mapsEnriched && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
                  <MapPin className="h-3.5 w-3.5" />
                  Google Places Verified
                </span>
              )}
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-slate-700">
                {trip.budgetTier} tier • {trip.pace} pace
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {trip.destination}
              {trip.country ? (
                <span className="font-normal text-slate-500">, {trip.country}</span>
              ) : null}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
              {trip.tagline}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs sm:text-sm font-medium text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-teal-600" />
                {trip.days} Days
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-teal-600" />
                {trip.travelers} {trip.travelers === 1 ? "Traveler" : "Travelers"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <PiggyBank className="h-4 w-4 text-teal-600" />
                Budget: {formatMoney(trip.budget, trip.currency)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => onSaveTrip({ ...trip, notes: notesDraft })}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
                isSaved
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  : "bg-slate-900 text-white hover:bg-slate-800"
              }`}
            >
              {isSaved ? (
                <>
                  <BookmarkCheck className="h-4 w-4" />
                  Saved Trip
                </>
              ) : (
                <>
                  <Bookmark className="h-4 w-4" />
                  {isSaving ? "Saving..." : "Save for Later"}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Export JSON
            </button>
          </div>
        </div>
      </div>

      {/* Main Split View: Left Content + Right Sticky Map */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Navigation Tabs */}
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xs">
            {(
              [
                {
                  id: "itinerary",
                  label: "Day-by-Day Itinerary",
                  icon: Calendar,
                  count: trip.itinerary.length,
                },
                {
                  id: "places",
                  label: "Places to Visit",
                  icon: Compass,
                  count: trip.placesToVisit.length,
                },
                {
                  id: "restaurants",
                  label: "Restaurants",
                  icon: Utensils,
                  count: trip.restaurants.length,
                },
                {
                  id: "budget",
                  label: "Budget & Tips",
                  icon: PiggyBank,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSelectedMarkerId(null);
                  }}
                  className={`flex flex-1 min-w-[130px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    active
                      ? "bg-teal-600 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  {"count" in tab && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        active
                          ? "bg-teal-500 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* TAB 1: ITINERARY */}
          {activeTab === "itinerary" && currentDayPlan && (
            <div className="space-y-4">
              {/* Day Selector Pills */}
              <div className="flex flex-wrap gap-2">
                {trip.itinerary.map((dayPlan) => {
                  const selected = dayPlan.day === currentDayPlan.day;
                  return (
                    <button
                      key={dayPlan.day}
                      type="button"
                      onClick={() => {
                        setActiveDay(dayPlan.day);
                        setSelectedMarkerId(null);
                      }}
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                        selected
                          ? "bg-slate-900 text-white shadow-xs"
                          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      Day {dayPlan.day}
                    </button>
                  );
                })}
              </div>

              {/* Active Day Card */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
                <div className="border-b border-slate-100 pb-4 mb-5 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                      Day {currentDayPlan.day} Schedule
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                      {currentDayPlan.title}
                    </h3>
                    {currentDayPlan.summary && (
                      <p className="text-sm text-slate-600 mt-1">
                        {currentDayPlan.summary}
                      </p>
                    )}
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-1.5 text-right">
                    <div className="text-[11px] text-slate-500">Est. Day Cost</div>
                    <div className="text-sm font-bold text-slate-900">
                      {formatMoney(currentDayPlan.estimatedDailyCost, trip.currency)}
                    </div>
                  </div>
                </div>

                {/* Timeline Stops */}
                <div className="space-y-4">
                  {currentDayPlan.activities.map((act, idx) => {
                    const isFocused = selectedMarkerId === act.id;
                    return (
                      <div
                        key={act.id}
                        onClick={() => setSelectedMarkerId(act.id)}
                        className={`group relative rounded-xl border p-4 transition cursor-pointer ${
                          isFocused
                            ? "border-teal-500 bg-teal-50/40 shadow-xs"
                            : "border-slate-200/80 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-start gap-3.5">
                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
                              act.type === "dining" ? "bg-orange-600" : "bg-blue-600"
                            }`}
                          >
                            {idx + 1}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                                <Clock className="h-3.5 w-3.5 text-slate-400" />
                                {act.timeSlot}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                                  PERIOD_BADGE[act.period]
                                }`}
                              >
                                {act.period}
                              </span>
                              <span className="text-xs text-slate-400">
                                • {act.duration}
                              </span>
                              <span className="ml-auto text-xs font-semibold text-slate-700">
                                {act.estimatedCost === 0
                                  ? "Free"
                                  : formatMoney(act.estimatedCost, trip.currency)}
                              </span>
                            </div>

                            <h4 className="text-sm font-bold text-slate-900">
                              {act.title}
                            </h4>
                            <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                              {act.description}
                            </p>

                            {act.tips && (
                              <div className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-amber-50/80 px-2.5 py-1.5 text-xs text-amber-900">
                                <Lightbulb className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
                                <span>{act.tips}</span>
                              </div>
                            )}

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1 truncate max-w-xs">
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                {act.address}
                              </span>
                              <a
                                href={
                                  act.googleMapsUrl ??
                                  buildGoogleMapsSearchUrl(
                                    `${act.placeName} ${trip.destination}`,
                                    act.lat,
                                    act.lng,
                                    act.placeId
                                  )
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-800"
                              >
                                Directions
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PLACES TO VISIT */}
          {activeTab === "places" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {trip.placesToVisit.map((place, idx) => {
                const isFocused = selectedMarkerId === place.id;
                return (
                  <div
                    key={place.id}
                    onClick={() => setSelectedMarkerId(place.id)}
                    className={`rounded-2xl border bg-white p-4 transition cursor-pointer ${
                      isFocused
                        ? "border-teal-500 ring-2 ring-teal-500/15"
                        : "border-slate-200/90 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                          {idx + 1}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-600">
                          {place.category}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {place.rating.toFixed(1)}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900">
                      {place.name}
                    </h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {place.description}
                    </p>

                    <div className="mt-3 space-y-1 text-xs text-slate-500">
                      {place.bestTimeToVisit && (
                        <div>
                          <span className="font-semibold text-slate-700">Best time:</span>{" "}
                          {place.bestTimeToVisit}
                        </div>
                      )}
                      {place.recommendedDuration && (
                        <div>
                          <span className="font-semibold text-slate-700">Duration:</span>{" "}
                          {place.recommendedDuration}
                        </div>
                      )}
                      <div className="truncate">
                        <span className="font-semibold text-slate-700">Address:</span>{" "}
                        {place.address}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                      <span className="font-semibold text-slate-800">
                        {place.estimatedCost === 0
                          ? "Free Entry"
                          : formatMoney(place.estimatedCost, trip.currency)}
                      </span>
                      <a
                        href={
                          place.googleMapsUrl ??
                          buildGoogleMapsSearchUrl(
                            `${place.name} ${trip.destination}`,
                            place.lat,
                            place.lng,
                            place.placeId
                          )
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                      >
                        Google Maps
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: RESTAURANTS */}
          {activeTab === "restaurants" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {trip.restaurants.map((rest, idx) => {
                const isFocused = selectedMarkerId === rest.id;
                return (
                  <div
                    key={rest.id}
                    onClick={() => setSelectedMarkerId(rest.id)}
                    className={`rounded-2xl border bg-white p-4 transition cursor-pointer ${
                      isFocused
                        ? "border-orange-500 ring-2 ring-orange-500/15"
                        : "border-slate-200/90 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-600 text-xs font-bold text-white">
                          {idx + 1}
                        </span>
                        {rest.priceLevel && (
                          <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-bold text-orange-700">
                            {rest.priceLevel}
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {rest.rating.toFixed(1)}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900">
                      {rest.name}
                    </h3>
                    {rest.cuisine && (
                      <div className="text-xs font-medium text-orange-700 mt-0.5">
                        {rest.cuisine}
                      </div>
                    )}
                    <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {rest.description}
                    </p>

                    <div className="mt-3 text-xs text-slate-500 truncate">
                      <MapPin className="inline h-3.5 w-3.5 mr-1 text-slate-400" />
                      {rest.address}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                      <span className="font-semibold text-slate-800">
                        Est. {formatMoney(rest.estimatedCost, trip.currency)}
                      </span>
                      <a
                        href={
                          rest.googleMapsUrl ??
                          buildGoogleMapsSearchUrl(
                            `${rest.name} ${trip.destination}`,
                            rest.lat,
                            rest.lng,
                            rest.placeId
                          )
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                      >
                        Google Maps
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 4: BUDGET & TIPS */}
          {activeTab === "budget" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-slate-900">
                    Estimated Budget Allocation
                  </h3>
                  <span className="text-sm font-bold text-teal-700">
                    {formatMoney(trip.budgetBreakdown.total, trip.currency)}
                  </span>
                </div>

                {/* Stacked Bar */}
                <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100 mb-5">
                  {budgetSegments.map((seg) => {
                    const pct =
                      trip.budgetBreakdown.total > 0
                        ? (seg.amount / trip.budgetBreakdown.total) * 100
                        : 0;
                    return (
                      <div
                        key={seg.label}
                        style={{ width: `${pct}%` }}
                        className={`${seg.color} transition-all`}
                        title={`${seg.label}: ${formatMoney(seg.amount, trip.currency)}`}
                      />
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  {budgetSegments.map((seg) => {
                    const pct =
                      trip.budgetBreakdown.total > 0
                        ? Math.round((seg.amount / trip.budgetBreakdown.total) * 100)
                        : 0;
                    return (
                      <div
                        key={seg.label}
                        className="flex items-center justify-between text-sm"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className={`h-3 w-3 rounded-full ${seg.color}`} />
                          <span className="text-slate-700">{seg.label}</span>
                        </div>
                        <div className="font-semibold text-slate-900">
                          {formatMoney(seg.amount, trip.currency)}{" "}
                          <span className="text-xs font-normal text-slate-500">
                            ({pct}%)
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Best Time to Visit
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">{trip.bestTimeToVisit}</p>
                </div>

                <div>
                  <h3 className="text-base font-bold text-slate-900 mb-2">
                    Local Tips & Transit Notes
                  </h3>
                  <ul className="space-y-2">
                    {trip.localTips.map((tip, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs sm:text-sm text-slate-700"
                      >
                        <Lightbulb className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="trip-notes"
                      className="text-sm font-bold text-slate-900"
                    >
                      Personal Trip Notes
                    </label>
                    {notesSavedToast && (
                      <span className="text-xs font-medium text-emerald-700">
                        Notes saved
                      </span>
                    )}
                  </div>
                  <textarea
                    id="trip-notes"
                    rows={3}
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    placeholder="Add flight confirmation codes, hotel ideas, or packing reminders..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm text-slate-800 outline-none focus:border-teal-500 focus:bg-white"
                  />
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveNotes}
                      className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                    >
                      Save Notes
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Sticky Map */}
        <div className="lg:col-span-5 lg:sticky lg:top-6">
          <TripMap
            center={trip.center}
            destination={trip.destination}
            currency={trip.currency}
            markers={mapMarkers}
            selectedMarkerId={selectedMarkerId}
            onSelectMarker={setSelectedMarkerId}
            showRouteLine={activeTab === "itinerary" || activeTab === "budget"}
          />
        </div>
      </div>
    </section>
  );
}

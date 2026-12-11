"use client";

import { Calendar, FolderHeart, MapPin, Trash2, Users, X } from "lucide-react";
import { formatMoney } from "@/lib/currency";
import type { TripPlan } from "@/types/trip";

interface SavedTripsDrawerProps {
  open: boolean;
  trips: TripPlan[];
  activeTripId?: string;
  onClose: () => void;
  onSelectTrip: (trip: TripPlan) => void;
  onDeleteTrip: (id: string) => Promise<void>;
}

export function SavedTripsDrawer({
  open,
  trips,
  activeTripId,
  onClose,
  onSelectTrip,
  onDeleteTrip,
}: SavedTripsDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <FolderHeart className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-900">
              Saved Trips ({trips.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved trips"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {trips.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center">
              <MapPin className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">
                No saved trips yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Generate a trip and click &ldquo;Save for Later&rdquo; to keep it here.
              </p>
            </div>
          ) : (
            trips.map((trip) => {
              const isActive = trip.id === activeTripId;
              return (
                <div
                  key={trip.id}
                  className={`rounded-2xl border p-4 transition ${
                    isActive
                      ? "border-teal-500 bg-teal-50/40"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTrip(trip);
                        onClose();
                      }}
                      className="text-left flex-1 cursor-pointer"
                    >
                      <h3 className="text-sm font-bold text-slate-900">
                        {trip.destination}
                        {trip.country ? `, ${trip.country}` : ""}
                      </h3>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                        {trip.tagline}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTrip(trip.id)}
                      aria-label={`Delete ${trip.destination} trip`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-teal-600" />
                      {trip.days}d
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-teal-600" />
                      {trip.travelers}
                    </span>
                    <span className="font-semibold text-slate-800">
                      {formatMoney(trip.budget, trip.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTrip(trip);
                        onClose();
                      }}
                      className="ml-auto text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                    >
                      Open Trip →
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import {
  Compass,
  DollarSign,
  Loader2,
  MapPin,
  Sparkles,
  Users,
  Calendar,
  Gauge,
} from "lucide-react";
import { CURRENCY_META, formatMoney } from "@/lib/currency";
import type { CurrencyCode, TravelPace, TripRequest } from "@/types/trip";

interface PlannerFormProps {
  initialRequest?: Partial<TripRequest>;
  isGenerating: boolean;
  onGenerate: (request: TripRequest) => Promise<void>;
}

const POPULAR_DESTINATIONS = [
  "Tokyo, Japan",
  "Paris, France",
  "Bali, Indonesia",
  "Rome, Italy",
  "New York City",
  "Jaipur, India",
  "Barcelona, Spain",
  "London, UK",
];

const INTEREST_OPTIONS = [
  "Culture & History",
  "Food & Markets",
  "Hidden Gems",
  "Nature & Parks",
  "Art & Museums",
  "Architecture",
  "Nightlife",
  "Shopping",
];

const PACE_OPTIONS: Array<{ value: TravelPace; label: string; desc: string }> = [
  { value: "relaxed", label: "Relaxed", desc: "3 stops/day" },
  { value: "balanced", label: "Balanced", desc: "4 stops/day" },
  { value: "packed", label: "Packed", desc: "5 stops/day" },
];

export function PlannerForm({
  initialRequest,
  isGenerating,
  onGenerate,
}: PlannerFormProps) {
  const [destination, setDestination] = useState(
    initialRequest?.destination ?? "Tokyo, Japan"
  );
  const [days, setDays] = useState(initialRequest?.days ?? 4);
  const [currency, setCurrency] = useState<CurrencyCode>(
    initialRequest?.currency ?? "USD"
  );
  const [budget, setBudget] = useState(initialRequest?.budget ?? 1800);
  const [travelers, setTravelers] = useState(initialRequest?.travelers ?? 2);
  const [pace, setPace] = useState<TravelPace>(
    initialRequest?.pace ?? "balanced"
  );
  const [interests, setInterests] = useState<string[]>(
    initialRequest?.interests ?? ["Culture & History", "Food & Markets", "Hidden Gems"]
  );
  const [formError, setFormError] = useState<string | null>(null);

  const applyBudgetPreset = (tier: "shoestring" | "moderate" | "luxury") => {
    const rate = CURRENCY_META[currency].rateFromUsd;
    const perPersonPerDayUsd =
      tier === "shoestring" ? 75 : tier === "moderate" ? 165 : 340;
    const computed = Math.round(perPersonPerDayUsd * days * travelers * rate);
    setBudget(Math.max(50, computed));
  };

  const toggleInterest = (tag: string) => {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmed = destination.trim();
    if (trimmed.length < 2) {
      setFormError("Enter a destination city, region, or country.");
      return;
    }
    if (budget < 50) {
      setFormError("Please enter a realistic total trip budget.");
      return;
    }
    await onGenerate({
      destination: trimmed,
      days,
      budget,
      currency,
      travelers,
      pace,
      interests,
    });
  };

  const perDay = Math.round(budget / Math.max(1, days));

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-sm"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Compass className="h-5 w-5 text-teal-600" />
            Design Your Trip
          </h2>
          <p className="text-sm text-slate-500">
            Choose a destination and budget—AI builds places, restaurants, and your daily route.
          </p>
        </div>
      </div>

      {/* Destination */}
      <div className="space-y-2.5 mb-5">
        <label
          htmlFor="destination-input"
          className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
        >
          Destination
        </label>
        <div className="relative">
          <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-teal-600" />
          <input
            id="destination-input"
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="e.g., Tokyo, Japan or Lisbon, Portugal"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-10 pr-4 text-sm font-medium text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
          />
        </div>
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {POPULAR_DESTINATIONS.map((city) => {
            const active =
              destination.trim().toLowerCase() === city.toLowerCase();
            return (
              <button
                key={city}
                type="button"
                onClick={() => setDestination(city)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-teal-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {city}
              </button>
            );
          })}
        </div>
      </div>

      {/* Days, Budget, Travelers Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-5">
        {/* Duration */}
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
          <label
            htmlFor="days-input"
            className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2"
          >
            <span className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-teal-600" />
              Duration
            </span>
            <span className="text-teal-700 font-bold">{days} days</span>
          </label>
          <input
            id="days-input"
            type="range"
            min={1}
            max={10}
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="w-full accent-teal-600 cursor-pointer"
          />
          <div className="mt-2 flex justify-between gap-1">
            {[2, 4, 5, 7].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`flex-1 rounded-lg py-1 text-xs font-medium transition ${
                  days === d
                    ? "bg-teal-600 text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>

        {/* Budget */}
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <label
              htmlFor="budget-input"
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              <DollarSign className="h-3.5 w-3.5 text-teal-600" />
              Total Budget
            </label>
            <select
              aria-label="Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-xs font-semibold text-slate-700 outline-none"
            >
              {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>
          <input
            id="budget-input"
            type="number"
            min={50}
            step={50}
            value={budget}
            onChange={(e) => setBudget(Math.max(0, Number(e.target.value)))}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-900 outline-none focus:border-teal-500"
          />
          <div className="mt-2 flex items-center justify-between gap-1">
            {(
              [
                ["shoestring", "Budget"],
                ["moderate", "Balanced"],
                ["luxury", "Luxury"],
              ] as const
            ).map(([tier, label]) => (
              <button
                key={tier}
                type="button"
                onClick={() => applyBudgetPreset(tier)}
                className="flex-1 rounded-lg border border-slate-200 bg-white py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            ~{formatMoney(perDay, currency)} / day total
          </p>
        </div>

        {/* Travelers & Pace */}
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <Users className="h-3.5 w-3.5 text-teal-600" />
              Travelers
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTravelers((t) => Math.max(1, t - 1))}
                className="h-6 w-6 rounded-md border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                -
              </button>
              <span className="w-5 text-center text-sm font-semibold text-slate-900">
                {travelers}
              </span>
              <button
                type="button"
                onClick={() => setTravelers((t) => Math.min(10, t + 1))}
                className="h-6 w-6 rounded-md border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                +
              </button>
            </div>
          </div>

          <div className="mt-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              <Gauge className="h-3.5 w-3.5 text-teal-600" />
              Pace
            </span>
            <div className="grid grid-cols-3 gap-1">
              {PACE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPace(opt.value)}
                  className={`rounded-lg py-1.5 px-1 text-center transition ${
                    pace === opt.value
                      ? "bg-teal-600 text-white"
                      : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <div className="text-[11px] font-semibold leading-tight">
                    {opt.label}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Interests */}
      <div className="mb-5">
        <span className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2">
          Interests & Vibe
        </span>
        <div className="flex flex-wrap gap-1.5">
          {INTEREST_OPTIONS.map((tag) => {
            const active = interests.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleInterest(tag)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition border ${
                  active
                    ? "border-teal-600 bg-teal-50 text-teal-800"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      {formError && (
        <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={isGenerating}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-65 cursor-pointer"
      >
        {isGenerating ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Generating Places, Restaurants & Day-by-Day Route...
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4" />
            Generate Complete Trip Plan
          </>
        )}
      </button>
    </form>
  );
}

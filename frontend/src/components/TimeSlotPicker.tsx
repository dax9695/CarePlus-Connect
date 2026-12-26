"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  RefreshCw,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";

export interface SlotItem {
  time: string; // "HH:MM"
  available: boolean;
}

interface TimeSlotPickerProps {
  slots: SlotItem[];
  selectedSlot: string;
  onSelect: (time: string) => void;
  loading?: boolean;
  onRefresh?: () => void;
  label?: string;
}

function format12Hour(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = mStr || "00";
  if (Number.isNaN(h)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${m} ${period}`;
}

export function TimeSlotPicker({
  slots,
  selectedSlot,
  onSelect,
  loading = false,
  onRefresh,
  label = "Pick Available Time Slot",
}: TimeSlotPickerProps) {
  const [bookedAlert, setBookedAlert] = useState<string | null>(null);

  const availableCount = slots.filter((s) => s.available).length;
  const bookedCount = slots.length - availableCount;

  const morning = slots.filter((s) => {
    const h = Number(s.time.split(":")[0]);
    return h < 12;
  });
  const afternoon = slots.filter((s) => {
    const h = Number(s.time.split(":")[0]);
    return h >= 12 && h < 16;
  });
  const evening = slots.filter((s) => {
    const h = Number(s.time.split(":")[0]);
    return h >= 16;
  });

  const sessions = [
    {
      key: "morning",
      title: "Morning",
      subtitle: "Before 12:00 PM",
      icon: Sunrise,
      iconColor: "text-amber-400",
      items: morning,
    },
    {
      key: "afternoon",
      title: "Afternoon",
      subtitle: "12:00 PM – 4:00 PM",
      icon: Sun,
      iconColor: "text-orange-400",
      items: afternoon,
    },
    {
      key: "evening",
      title: "Evening",
      subtitle: "After 4:00 PM",
      icon: Sunset,
      iconColor: "text-violet-400",
      items: evening,
    },
  ].filter((sec) => sec.items.length > 0);

  const handleSlotClick = (slot: SlotItem) => {
    if (!slot.available) {
      setBookedAlert(
        `${format12Hour(slot.time)} is already booked. Please choose a green available slot.`
      );
      return;
    }
    setBookedAlert(null);
    onSelect(slot.time);
  };

  return (
    <div className="space-y-4">
      {/* Header + Live Refresh + Summary Counts */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-violet-400" />
          <span className="text-xs font-extrabold uppercase tracking-wide text-slate-200">
            {label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {slots.length > 0 && (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {availableCount} Available
              </span>
              {bookedCount > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/45 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
                  {bookedCount} Booked
                </span>
              )}
            </>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-cyan-400/50 hover:text-white"
            >
              <RefreshCw
                className={`h-3 w-3 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          )}
        </div>
      </div>

      {/* Real-world Booking Legend */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-white/10 bg-[#141920]/70 px-3.5 py-2 text-[11px] font-semibold text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-emerald-400/60 bg-emerald-500/20" />
          Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-gradient-to-r from-cyan-400 to-teal-400" />
          Selected
        </span>
        <span className="inline-flex items-center gap-1.5 text-rose-300">
          <span className="h-2.5 w-2.5 rounded-sm border border-rose-500/70 bg-rose-500/30" />
          Booked (Unavailable)
        </span>
      </div>

      {/* Red Alert Banner for Already-Booked Slots */}
      {bookedAlert ? (
        <div
          role="alert"
          className="animate-fade-up flex items-center gap-2.5 rounded-xl border border-rose-500/55 bg-rose-500/20 px-3.5 py-2.5 text-xs font-bold text-rose-200 shadow-sm"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{bookedAlert}</span>
        </div>
      ) : bookedCount > 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-[11px] font-semibold text-rose-200">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>
            {bookedCount} slot{bookedCount > 1 ? "s are" : " is"} already booked
            (marked in red). Please select an available slot.
          </span>
        </div>
      ) : null}

      {/* Loading / Empty / Session-Grouped Grid */}
      {loading && slots.length === 0 ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#141920]/60 py-8 text-xs font-semibold text-slate-400">
          <RefreshCw className="h-4 w-4 animate-spin text-cyan-400" />
          Checking live slot availability...
        </div>
      ) : slots.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#141920]/60 py-8 text-center text-xs font-semibold text-slate-400">
          No OPD slots found for the selected doctor and date.
        </div>
      ) : availableCount === 0 ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/50 bg-rose-500/15 px-4 py-5 text-center"
        >
          <AlertTriangle className="mx-auto h-6 w-6 text-rose-400" />
          <p className="mt-2 text-sm font-extrabold text-rose-200">
            All Slots Fully Booked for This Date
          </p>
          <p className="mt-1 text-xs text-rose-200/80">
            Please choose another date or specialist doctor above.
          </p>
        </div>
      ) : null}

      {sessions.length > 0 && (
        <div className="space-y-4">
          {sessions.map((session) => {
            const Icon = session.icon;
            const openInSession = session.items.filter((i) => i.available).length;
            return (
              <div
                key={session.key}
                className="rounded-2xl border border-white/10 bg-[#141920]/55 p-3.5 sm:p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 ${session.iconColor}`} />
                    <span className="text-xs font-extrabold text-white">
                      {session.title}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {session.subtitle}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      openInSession > 0
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-rose-500/20 text-rose-300"
                    }`}
                  >
                    {openInSession > 0 ? `${openInSession} open` : "Full"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
                  {session.items.map((slot) => {
                    const isSelected = selectedSlot === slot.time && slot.available;
                    const isBooked = !slot.available;
                    return (
                      <button
                        key={slot.time}
                        type="button"
                        aria-disabled={isBooked}
                        aria-pressed={isSelected}
                        onClick={() => handleSlotClick(slot)}
                        className={`tabular-nums relative flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition ${
                          isSelected
                            ? "border-cyan-300 bg-gradient-to-br from-cyan-500 to-teal-500 text-white shadow-[0_0_20px_rgba(6,182,212,0.35)] ring-2 ring-cyan-300/40"
                            : isBooked
                            ? "cursor-not-allowed border-rose-500/55 bg-rose-500/15 text-rose-200 hover:border-rose-400 hover:bg-rose-500/25"
                            : "border-emerald-500/30 bg-emerald-500/[0.06] text-slate-100 hover:-translate-y-0.5 hover:border-cyan-400 hover:bg-cyan-500/15"
                        }`}
                      >
                        <span
                          className={`text-xs font-extrabold ${
                            isBooked ? "line-through decoration-rose-400/80" : ""
                          }`}
                        >
                          {format12Hour(slot.time)}
                        </span>
                        <span
                          className={`mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold ${
                            isSelected
                              ? "text-cyan-50"
                              : isBooked
                              ? "text-rose-300"
                              : "text-emerald-300"
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <CheckCircle2 className="h-2.5 w-2.5" />
                              Selected
                            </>
                          ) : isBooked ? (
                            <>
                              <Lock className="h-2.5 w-2.5" />
                              Booked
                            </>
                          ) : (
                            "Open"
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

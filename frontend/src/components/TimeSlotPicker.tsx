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
import { useAppPreferences } from "./AppPreferences";

export interface SlotItem {
  time: string;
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
  const { t } = useAppPreferences();
  const [bookedAlert, setBookedAlert] = useState<string | null>(null);

  const availableCount = slots.filter((s) => s.available).length;
  const bookedCount = slots.length - availableCount;

  const morning = slots.filter((s) => Number(s.time.split(":")[0]) < 12);
  const afternoon = slots.filter((s) => {
    const h = Number(s.time.split(":")[0]);
    return h >= 12 && h < 16;
  });
  const evening = slots.filter((s) => Number(s.time.split(":")[0]) >= 16);

  const sessions = [
    { key: "morning", title: "Morning", subtitle: "Before 12:00 PM", icon: Sunrise, items: morning },
    { key: "afternoon", title: "Afternoon", subtitle: "12:00 PM – 4:00 PM", icon: Sun, items: afternoon },
    { key: "evening", title: "Evening", subtitle: "After 4:00 PM", icon: Sunset, items: evening },
  ].filter((sec) => sec.items.length > 0);

  const handleSlotClick = (slot: SlotItem) => {
    if (!slot.available) {
      setBookedAlert(
        `${format12Hour(slot.time)} is already booked. Please choose an open slot.`
      );
      return;
    }
    setBookedAlert(null);
    onSelect(slot.time);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-ink">{label}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {slots.length > 0 && (
            <>
              <span className="pill-ok font-clinical-mono inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                {availableCount} {t.modules.openSlots}
              </span>
              {bookedCount > 0 && (
                <span className="pill-err font-clinical-mono inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                  {bookedCount} {t.modules.bookedSlots}
                </span>
              )}
            </>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="btn-press inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-muted hover:text-ink"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
              {t.modules.refresh}
            </button>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-line bg-subtle px-3.5 py-2 text-[11px] font-medium text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-status-ok-line bg-status-ok" />
          {t.modules.available}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-accent" />
          {t.modules.selected}
        </span>
        <span className="inline-flex items-center gap-1.5 text-status-err-fg">
          <span className="h-2.5 w-2.5 rounded-sm border border-status-err-line bg-status-err" />
          {t.modules.bookedSlots}
        </span>
      </div>

      {bookedAlert ? (
        <div
          role="alert"
          className="pill-err animate-fade-in flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-xs font-medium"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{bookedAlert}</span>
        </div>
      ) : bookedCount > 0 ? (
        <div className="pill-warn flex items-center gap-2 rounded-lg px-3.5 py-2 text-[11px] font-medium">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>
            {bookedCount} slot{bookedCount > 1 ? "s are" : " is"} already booked. Please choose an available slot.
          </span>
        </div>
      ) : null}

      {loading && slots.length === 0 ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-line bg-subtle py-8 text-xs font-medium text-ink-muted">
          <RefreshCw className="h-4 w-4 animate-spin text-accent" />
          Checking live slot availability...
        </div>
      ) : slots.length === 0 ? (
        <div className="rounded-xl border border-line bg-subtle py-8 text-center text-xs text-ink-muted">
          No OPD slots found for the selected doctor and date.
        </div>
      ) : availableCount === 0 ? (
        <div role="alert" className="pill-err rounded-xl px-4 py-6 text-center">
          <AlertTriangle className="mx-auto h-6 w-6" />
          <p className="mt-2 text-sm font-semibold">
            All Slots Fully Booked for This Date
          </p>
          <p className="mt-1 text-xs opacity-90">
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
                className="rounded-xl border border-line bg-subtle p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-accent" />
                    <span className="text-xs font-semibold text-ink">
                      {session.title}
                    </span>
                    <span className="text-[11px] text-ink-muted">
                      {session.subtitle}
                    </span>
                  </div>
                  <span
                    className={`font-clinical-mono rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      openInSession > 0 ? "pill-ok" : "pill-err"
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
                        className={`btn-press font-clinical-mono flex flex-col items-center justify-center rounded-lg border px-2 py-2.5 text-center transition-colors duration-150 ${
                          isSelected
                            ? "border-accent bg-accent text-accent-fg"
                            : isBooked
                            ? "cursor-not-allowed border-status-err-line bg-status-err text-status-err-fg opacity-80"
                            : "border-line bg-surface text-ink hover:border-accent hover:bg-accent-soft"
                        }`}
                      >
                        <span
                          className={`text-xs font-semibold ${
                            isBooked ? "line-through" : ""
                          }`}
                        >
                          {format12Hour(slot.time)}
                        </span>
                        <span
                          className={`mt-0.5 inline-flex items-center gap-1 font-sans text-[10px] font-medium ${
                            isSelected
                              ? "text-accent-fg/90"
                              : isBooked
                              ? "text-status-err-fg"
                              : "text-status-ok-fg"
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

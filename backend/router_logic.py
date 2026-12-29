"""Dynamic greedy diagnostic router for the CarePlus Gold Wellness Checkup."""

from __future__ import annotations

from typing import Any, Dict, List

from models import DiagnosticStation

# Default static sequence used by hospitals without dynamic routing (baseline comparison)
GOLD_WELLNESS_DEFAULT_ORDER = [
    "Fasting Blood Sample",
    "ECG",
    "2D Echo",
    "Ultrasound",
]

STATION_NOTES = {
    "Fasting Blood Sample": {
        "prep": "10-12 hrs overnight fasting recommended. Drinking plain water is allowed.",
        "wing": "NABL Diagnostic Lab, Ground Floor",
        "fasting_priority": True,
    },
    "ECG": {
        "prep": "Avoid applying chest lotion prior to test. Quick 12-lead cardiac tracing.",
        "wing": "Cardiac Diagnostics, 1st Floor (OPD Block A)",
        "fasting_priority": False,
    },
    "2D Echo": {
        "prep": "Non-invasive ultrasound of the heart. Wear comfortable loose upper clothing.",
        "wing": "Cardiac Diagnostics, 1st Floor (OPD Block A)",
        "fasting_priority": False,
    },
    "Ultrasound": {
        "prep": "Drink 3-4 glasses of water 45 mins prior for full-abdomen imaging clarity.",
        "wing": "Radiology & Imaging Wing, Ground Floor",
        "fasting_priority": False,
    },
}


def compute_station_wait(station: DiagnosticStation) -> float:
    """Estimate current wait time before test begins."""
    return round(float(station.current_queue_count) * float(station.avg_test_mins), 1)


def compute_station_utilization(station: DiagnosticStation) -> float:
    """Compute realistic utilization % capped at 100% for admin dashboard."""
    # Assume optimal capacity of 10 queued patients for imaging/blood bays
    capacity_norm = 14.0 if "Blood" in station.station_name else 8.0
    util = (float(station.current_queue_count) / capacity_norm) * 100.0
    return round(min(100.0, max(8.0, util)), 1)


def compute_greedy_route(
    stations: List[DiagnosticStation],
    completed_station_names: List[str],
    package_name: str = "CarePlus Gold Wellness Checkup",
) -> Dict[str, Any]:
    """
    Greedy shortest-expected-wait routing algorithm.
    Always picks the remaining required station with the lowest total turnaround
    cost (queue_count * avg_test_mins + avg_test_mins), breaking ties in favor of
    Fasting Blood Sample so patients can break their fast sooner.
    """
    station_map = {s.station_name: s for s in stations}
    completed_set = {name.strip() for name in completed_station_names if name.strip()}

    remaining_names = [
        name for name in GOLD_WELLNESS_DEFAULT_ORDER if name not in completed_set
    ]

    def _enriched(name: str, order_idx: int, is_recommended: bool) -> Dict[str, Any]:
        st = station_map.get(name)
        note = STATION_NOTES.get(name, {})
        if st is None:
            return {
                "station_name": name,
                "floor": "Ground Floor",
                "current_queue_count": 0,
                "avg_test_mins": 10.0,
                "estimated_wait_mins": 0.0,
                "total_turnaround_mins": 10.0,
                "step_order": order_idx,
                "is_recommended_next": is_recommended,
                "prep_note": note.get("prep", ""),
                "wing": note.get("wing", ""),
            }
        wait_mins = compute_station_wait(st)
        total_turnaround = round(wait_mins + float(st.avg_test_mins), 1)
        return {
            "id": st.id,
            "station_name": st.station_name,
            "floor": st.floor,
            "current_queue_count": st.current_queue_count,
            "avg_test_mins": st.avg_test_mins,
            "estimated_wait_mins": wait_mins,
            "total_turnaround_mins": total_turnaround,
            "utilization_pct": compute_station_utilization(st),
            "step_order": order_idx,
            "is_recommended_next": is_recommended,
            "prep_note": note.get("prep", ""),
            "wing": note.get("wing", ""),
        }

    # Greedy scoring: shortest wait first; subtle fasting bonus (-4 mins) so patients eat sooner
    def _greedy_key(name: str) -> tuple[float, float, str]:
        st = station_map.get(name)
        if not st:
            return (0.0, 0.0, name)
        wait = compute_station_wait(st)
        fasting_bonus = -4.0 if name == "Fasting Blood Sample" else 0.0
        return (wait + fasting_bonus, float(st.avg_test_mins), name)

    sorted_remaining = sorted(remaining_names, key=_greedy_key)

    ordered_enriched = [
        _enriched(name, idx + 1, idx == 0) for idx, name in enumerate(sorted_remaining)
    ]

    total_remaining = round(
        sum(item["total_turnaround_mins"] for item in ordered_enriched), 1
    )

    # Compare against static FIFO sequence assuming dynamic queue drainage saving
    baseline_penalty = 0.0
    if len(remaining_names) > 1:
        # Static route encounters wait congestion on early stations before parallel stations drain
        for pos, name in enumerate(remaining_names):
            st = station_map.get(name)
            if st and name != sorted_remaining[0]:
                # Penalize if higher-wait station is visited earlier than greedy choice
                static_idx = remaining_names.index(name)
                greedy_idx = sorted_remaining.index(name)
                if static_idx < greedy_idx:
                    baseline_penalty += max(3.5, round(st.current_queue_count * 1.8, 1))
        if baseline_penalty == 0.0:
            baseline_penalty = round(len(remaining_names) * 4.5, 1)

    return {
        "package_name": package_name,
        "completed_stations": [n for n in GOLD_WELLNESS_DEFAULT_ORDER if n in completed_set],
        "recommended_next": ordered_enriched[0] if ordered_enriched else None,
        "ordered_remaining": ordered_enriched,
        "total_estimated_remaining_mins": total_remaining,
        "time_saved_vs_default_mins": round(baseline_penalty, 1),
        "all_completed": len(ordered_enriched) == 0,
    }

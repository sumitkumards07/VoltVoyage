// ═══════════════════════════════════════════════════════════════════
// MealHeuristicEngine.ts
// Dynamic meal/activity categorization based on projected arrival time
// Indian-context time mapping for charging stop personalization
// ═══════════════════════════════════════════════════════════════════

export interface BreakActivity {
  activityType: string;
  suggestedDurationMins: number;
  poiSearchTag: string;
  icon: string;              // MaterialIcons name
  safetyFlag?: boolean;      // Late-night stops
}

/**
 * Evaluates the time of day and returns the optimal break activity.
 * Uses an Indian-context time matrix for highway stops.
 */
export function getBreakActivity(arrivalTime: Date): BreakActivity {
  const hour = arrivalTime.getHours();
  const minute = arrivalTime.getMinutes();
  const timeFloat = hour + minute / 60; // e.g. 13:30 → 13.5

  if (timeFloat >= 6.0 && timeFloat < 10.5) {
    return {
      activityType: 'Breakfast',
      suggestedDurationMins: 35,
      poiSearchTag: 'cafe, breakfast, bakery',
      icon: 'free-breakfast',
    };
  }

  if (timeFloat >= 10.5 && timeFloat < 12.5) {
    return {
      activityType: 'Morning Tea',
      suggestedDurationMins: 20,
      poiSearchTag: 'cafe, tea stall',
      icon: 'local-cafe',
    };
  }

  if (timeFloat >= 12.5 && timeFloat < 15.5) {
    return {
      activityType: 'Lunch',
      suggestedDurationMins: 50,
      poiSearchTag: 'restaurant, dhaba',
      icon: 'restaurant',
    };
  }

  if (timeFloat >= 15.5 && timeFloat < 18.5) {
    return {
      activityType: 'Evening Chai',
      suggestedDurationMins: 25,
      poiSearchTag: 'cafe, snacks',
      icon: 'local-cafe',
    };
  }

  if (timeFloat >= 18.5 && timeFloat < 22.0) {
    return {
      activityType: 'Dinner',
      suggestedDurationMins: 50,
      poiSearchTag: 'restaurant, family diner',
      icon: 'dinner-dining',
    };
  }

  // 22:00 - 06:00 → Late Night Pitstop
  return {
    activityType: 'Late Night Pitstop',
    suggestedDurationMins: 20,
    poiSearchTag: '24/7 convenience store',
    icon: 'nightlight',
    safetyFlag: true,
  };
}

/**
 * Generate the human-readable sync message between charge time and break time.
 * This creates the "magic" — telling the user their car will be ready before lunch is over.
 */
export function generateSyncMessage(
  chargeTimeMins: number,
  breakTimeMins: number,
  activityType: string,
  nextStopName: string
): { status: 'Relaxed' | 'Waiting'; message: string } {
  if (chargeTimeMins <= breakTimeMins) {
    const extraMins = breakTimeMins - chargeTimeMins;
    return {
      status: 'Relaxed',
      message: `Your car will be ready ${extraMins > 0 ? extraMins + ' mins ' : ''}before your ${activityType.toLowerCase()} is over. Sufficient charge to reach ${nextStopName}.`,
    };
  } else {
    const extraMins = chargeTimeMins - breakTimeMins;
    return {
      status: 'Waiting',
      message: `Extending ${activityType.toLowerCase()} by ${extraMins} mins to ensure safe arrival at ${nextStopName}.`,
    };
  }
}

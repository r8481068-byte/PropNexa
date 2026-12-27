const APPOINTMENT_STATUSES = [
  "pending",
  "confirmed",
  "rejected",
  "cancelled",
  "reschedule_requested",
  "completed",
  "no_show",
];

const ACTIVE_RESERVATION_STATUSES = ["confirmed"];
const TERMINAL_STATUSES = ["rejected", "cancelled", "completed", "no_show"];

const VISIT_TYPES = ["in_person"];

/**
 * Centralized transition table.
 * Prevents arbitrary or invalid status jumps from the frontend.
 */
const ALLOWED_TRANSITIONS = {
  pending: {
    owner: ["confirmed", "rejected", "cancelled", "reschedule_requested"],
    buyer: ["cancelled", "reschedule_requested"],
  },
  confirmed: {
    owner: ["cancelled", "reschedule_requested", "completed", "no_show"],
    buyer: ["cancelled", "reschedule_requested"],
  },
  reschedule_requested: {
    owner: ["confirmed", "rejected", "cancelled", "reschedule_requested"],
    buyer: ["confirmed", "rejected", "cancelled", "reschedule_requested"],
  },
  rejected: { owner: [], buyer: [] },
  cancelled: { owner: [], buyer: [] },
  completed: { owner: [], buyer: [] },
  no_show: { owner: [], buyer: [] },
};

const canTransition = (fromStatus, toStatus, actorRole) => {
  const allowed = ALLOWED_TRANSITIONS[fromStatus]?.[actorRole];
  if (!Array.isArray(allowed)) return false;
  return allowed.includes(toStatus);
};

const isTerminalStatus = (status) => TERMINAL_STATUSES.includes(status);

module.exports = {
  APPOINTMENT_STATUSES,
  ACTIVE_RESERVATION_STATUSES,
  TERMINAL_STATUSES,
  VISIT_TYPES,
  ALLOWED_TRANSITIONS,
  canTransition,
  isTerminalStatus,
};

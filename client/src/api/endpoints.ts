export const API_ENDPOINTS = {
  AUTH: {
    REGISTER: "/users/register",
    LOGIN: "/users/login",
    REFRESH: "/users/refresh",
    LOGOUT: "/users/logout",
    LOGOUT_ALL: "/users/logout-all",
    ME: "/users/me",
  },
  WATER_SCHEDULES: {
    BASE: "/water-schedules",
    CALENDAR: "/water-schedules/calendar/overview",
    BY_ID: (id: string) => `/water-schedules/${id}`,
    RESCHEDULE: (id: string) => `/water-schedules/${id}/reschedule`,
    CANCEL: (id: string) => `/water-schedules/${id}/cancel`,
    REASSIGN_RULE: (ruleId: string) => `/water-schedules/rules/${ruleId}/reassign`,
  },
  PUBLIC: {
    WARDS: "/public/wards",
    WARD_SCHEDULES: (wardId: string) => `/public/wards/${wardId}/water-schedules`,
    SCHEDULES: "/public/water-schedules",
    SCHEDULE_BY_ID: (id: string) => `/public/water-schedules/${id}`,
  },
  PLUMBER: {
    DISPATCHES: "/plumber/dispatches",
    CALENDAR: "/plumber/dispatches/calendar/dates", // mounted inside waterDispatchRouter at /plumber/dispatches
    DISPATCH_BY_ID: (id: string) => `/plumber/dispatches/${id}`,
    START: (id: string) => `/plumber/dispatches/${id}/start`,
    COMPLETE: (id: string) => `/plumber/dispatches/${id}/complete`,
  },
} as const;

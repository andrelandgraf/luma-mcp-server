import { z } from "zod/v3";

export const eventSchema = z
  .object({
    id: z.string().optional(),
    api_id: z.string().optional(),
    name: z.string().optional(),
    start_at: z.string().optional(),
    end_at: z.string().nullable().optional(),
    timezone: z.string().optional(),
    url: z.string().optional(),
    visibility: z.string().optional(),
    description_md: z.string().nullable().optional(),
    meeting_url: z.string().nullable().optional(),
    geo_address_json: z.unknown().optional(),
  })
  .passthrough();

export const listEventsResponseSchema = z
  .object({
    entries: z
      .array(
        z
          .object({
            api_id: z.string().optional(),
            event: eventSchema,
          })
          .passthrough(),
      )
      .default([]),
    next_cursor: z.string().nullable().optional(),
  })
  .passthrough();

export const getEventResponseSchema = z
  .object({
    event: eventSchema,
  })
  .passthrough();

export const createEventResponseSchema = z.object({
  api_id: z.string(),
});

export type Event = z.infer<typeof eventSchema>;
export type ListEventsResponse = z.infer<typeof listEventsResponseSchema>;
export type GetEventResponse = z.infer<typeof getEventResponseSchema>;
export type CreateEventResponse = z.infer<typeof createEventResponseSchema>;

export type SortDirection = "asc" | "desc" | "asc nulls last" | "desc nulls last";
export type Visibility = "public" | "members-only" | "private";

export type GeoAddress =
  | {
      type: "manual";
      address: string;
    }
  | {
      type: "google";
      place_id: string;
      description?: string | null;
    };

export type ListEventsQuery = {
  before?: string;
  after?: string;
  pagination_cursor?: string;
  pagination_limit?: number;
  sort_column?: "start_at";
  sort_direction?: SortDirection;
};

export type CreateEventPayload = {
  name: string;
  start_at: string;
  timezone: string;
  end_at?: string;
  description_md?: string;
  geo_address_json?: GeoAddress;
  meeting_url?: string;
  visibility?: Visibility;
  slug?: string;
  max_capacity?: number | null;
  suppress_notifications?: boolean;
};

export type UpdateEventPayload = {
  event_api_id: string;
  name?: string;
  start_at?: string;
  timezone?: string;
  end_at?: string;
  description_md?: string;
  geo_address_json?: GeoAddress;
  meeting_url?: string;
  visibility?: Visibility;
  slug?: string;
  max_capacity?: number | null;
  suppress_notifications?: boolean;
};

export type AddGuestsPayload = {
  event_api_id: string;
  guests: Array<{
    email: string;
    name?: string | null;
  }>;
};

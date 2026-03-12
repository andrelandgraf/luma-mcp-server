import { z } from "zod/v3";
import {
  createEventResponseSchema,
  getEventResponseSchema,
  listEventsResponseSchema,
  type AddGuestsPayload,
  type CreateEventPayload,
  type Event,
  type ListEventsQuery,
  type ListEventsResponse,
  type UpdateEventPayload,
} from "./types";

const LUMA_BASE_URL = "https://public-api.luma.com";

type JsonObject = Record<string, unknown>;

type RequestOptions<T> = {
  query?: Record<string, string | number | undefined>;
  body?: JsonObject;
  responseSchema?: z.ZodTypeAny;
};

export class LumaApiError extends Error {
  public readonly status: number;
  public readonly body: unknown;

  public constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LumaApiError";
    this.status = status;
    this.body = body;
  }
}

export class LumaClient {
  private readonly apiKey: string;

  public constructor(apiKey: string) {
    if (apiKey.trim().length === 0) {
      throw new Error("Luma API key must not be empty.");
    }
    this.apiKey = apiKey;
  }

  public async listEvents(query: ListEventsQuery = {}): Promise<ListEventsResponse> {
    return this.request<ListEventsResponse>("GET", "/v1/calendar/list-events", {
      query,
      responseSchema: listEventsResponseSchema,
    });
  }

  public async listUpcomingEvents(limit = 25): Promise<ListEventsResponse> {
    return this.listEvents({
      after: new Date().toISOString(),
      pagination_limit: limit,
      sort_column: "start_at",
      sort_direction: "asc",
    });
  }

  public async fetchAllEvents(paginationLimit = 100): Promise<Event[]> {
    const events: Event[] = [];
    let cursor: string | undefined;
    let guard = 0;

    do {
      const page = await this.listEvents({
        pagination_cursor: cursor,
        pagination_limit: paginationLimit,
        sort_column: "start_at",
        sort_direction: "asc",
      });

      for (const entry of page.entries) {
        events.push(entry.event);
      }

      cursor = page.next_cursor ?? undefined;
      guard += 1;
      if (guard > 1000) {
        throw new Error("Pagination guard reached while fetching all events.");
      }
    } while (cursor);

    return events;
  }

  public async searchEventsByLumaLink(link: string): Promise<Event[]> {
    const normalizedTarget = normalizeLumaLink(link);
    const allEvents = await this.fetchAllEvents();

    return allEvents.filter((event) => {
      const eventUrl = typeof event.url === "string" ? event.url : "";
      return normalizeLumaLink(eventUrl) === normalizedTarget;
    });
  }

  public async getEvent(id: string): Promise<Event> {
    const response = await this.request<{ event: Event }>("GET", "/v1/event/get", {
      query: { id },
      responseSchema: getEventResponseSchema,
    });
    return response.event;
  }

  public async createEvent(payload: CreateEventPayload): Promise<{ api_id: string }> {
    return this.request<{ api_id: string }>("POST", "/v1/event/create", {
      body: payload as JsonObject,
      responseSchema: createEventResponseSchema,
    });
  }

  public async updateEvent(payload: UpdateEventPayload): Promise<void> {
    await this.request("POST", "/v1/event/update", {
      body: payload as JsonObject,
    });
  }

  public async addGuests(payload: AddGuestsPayload): Promise<void> {
    await this.request("POST", "/v1/event/add-guests", {
      body: payload as JsonObject,
    });
  }

  private async request<T = unknown>(
    method: "GET" | "POST",
    path: string,
    options: RequestOptions<T> = {},
  ): Promise<T> {
    const url = new URL(path, LUMA_BASE_URL);
    if (options.query) {
      for (const [key, value] of Object.entries(options.query)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const response = await fetch(url.toString(), {
      method,
      headers: {
        "content-type": "application/json",
        "x-luma-api-key": this.apiKey,
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const rawBody = await parseJsonSafely(response);
    if (!response.ok) {
      throw new LumaApiError(
        `Luma API request failed: ${method} ${path} (${response.status})`,
        response.status,
        rawBody,
      );
    }

    if (!options.responseSchema) {
      return undefined as T;
    }

    return options.responseSchema.parse(rawBody) as T;
  }
}

async function parseJsonSafely(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) {
    return {};
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { raw: text };
  }
}

function normalizeLumaLink(link: string): string {
  const cleaned = link.trim();
  if (cleaned.length === 0) {
    return "";
  }

  try {
    const url = cleaned.startsWith("http://") || cleaned.startsWith("https://")
      ? new URL(cleaned)
      : new URL(`https://${cleaned}`);

    const host = url.hostname.replace(/^www\./u, "").toLowerCase();
    const path = url.pathname.replace(/\/+$/u, "").toLowerCase();
    return `${host}${path}`;
  } catch {
    return cleaned
      .replace(/^https?:\/\//u, "")
      .replace(/^www\./u, "")
      .replace(/\/+$/u, "")
      .toLowerCase();
  }
}

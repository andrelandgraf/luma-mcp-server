import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod/v3";
import { LumaClient } from "../luma-client/client";

const listEventsPageInput = z.object({
  before: z.string().datetime().optional(),
  after: z.string().datetime().optional(),
  pagination_cursor: z.string().optional(),
  pagination_limit: z.number().int().min(1).max(200).optional(),
  sort_direction: z.enum(["asc", "desc", "asc nulls last", "desc nulls last"]).optional(),
});

const createEventInput = z.object({
  name: z.string().min(1),
  start_at: z.string().datetime(),
  timezone: z.string().min(1),
  end_at: z.string().datetime().optional(),
  description_md: z.string().optional(),
  meeting_url: z.string().url().optional(),
  visibility: z.enum(["public", "members-only", "private"]).optional(),
  slug: z.string().min(3).max(50).optional(),
  max_capacity: z.number().int().nullable().optional(),
  geo_address_json: z
    .union([
      z.object({
        type: z.literal("manual"),
        address: z.string().min(1),
      }),
      z.object({
        type: z.literal("google"),
        place_id: z.string().min(1),
        description: z.string().nullable().optional(),
      }),
    ])
    .optional(),
});

const updateEventInput = createEventInput.extend({
  event_api_id: z.string().min(1),
  suppress_notifications: z.boolean().optional(),
  name: createEventInput.shape.name.optional(),
  start_at: createEventInput.shape.start_at.optional(),
  timezone: createEventInput.shape.timezone.optional(),
});

const addGuestsInput = z.object({
  event_api_id: z.string().min(1),
  guests: z.array(
    z.object({
      email: z.string().email(),
      name: z.string().nullable().optional(),
    }),
  ),
});

export function createLumaMcpServer(apiKey: string): McpServer {
  const lumaClient = new LumaClient(apiKey);
  const server = new McpServer({
    name: "luma-mcp-server",
    version: "0.1.0",
  });

  server.registerTool(
    "list_upcoming_events",
    {
      title: "List Upcoming Events",
      description: "List upcoming Luma events from now onward.",
      inputSchema: z.object({
        pagination_limit: z.number().int().min(1).max(200).default(25).optional(),
      }),
    },
    async ({ pagination_limit }) => {
      try {
        const result = await lumaClient.listUpcomingEvents(pagination_limit ?? 25);
        return success(result);
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "list_events_paginated",
    {
      title: "List Events (Paginated)",
      description: "Fetch one page of events with optional cursor and time filters.",
      inputSchema: listEventsPageInput,
    },
    async (input) => {
      try {
        const result = await lumaClient.listEvents({
          ...input,
          sort_column: "start_at",
        });
        return success(result);
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "fetch_all_events",
    {
      title: "Fetch All Events",
      description: "Iterate through all pages and return all events (past + upcoming).",
      inputSchema: z.object({
        pagination_limit: z.number().int().min(1).max(200).default(100).optional(),
      }),
    },
    async ({ pagination_limit }) => {
      try {
        const events = await lumaClient.fetchAllEvents(pagination_limit ?? 100);
        return success({
          count: events.length,
          events,
        });
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "search_events_by_luma_link",
    {
      title: "Search Events by Luma Link",
      description: "Search across all events by canonicalized Luma event URL.",
      inputSchema: z.object({
        link: z.string().min(1),
      }),
    },
    async ({ link }) => {
      try {
        const events = await lumaClient.searchEventsByLumaLink(link);
        return success({
          count: events.length,
          events,
        });
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "create_event",
    {
      title: "Create Event",
      description: "Create a new Luma event (including private visibility support).",
      inputSchema: createEventInput,
    },
    async (input) => {
      try {
        const result = await lumaClient.createEvent(input);
        return success(result);
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "update_event",
    {
      title: "Update Event",
      description: "Update details for an existing Luma event by event_api_id.",
      inputSchema: updateEventInput,
    },
    async (input) => {
      try {
        await lumaClient.updateEvent(input);
        return success({ updated: true, event_api_id: input.event_api_id });
      } catch (error) {
        return failure(error);
      }
    },
  );

  server.registerTool(
    "add_guests_to_event",
    {
      title: "Add Guests to Event",
      description:
        "Add guests to an event by email. Luma API supports add-guests with status Going.",
      inputSchema: addGuestsInput,
    },
    async (input) => {
      try {
        await lumaClient.addGuests(input);
        return success({
          added: input.guests.length,
          event_api_id: input.event_api_id,
        });
      } catch (error) {
        return failure(error);
      }
    },
  );

  return server;
}

function success(payload: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function failure(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return {
    content: [
      {
        type: "text" as const,
        text: `Error: ${message}`,
      },
    ],
    isError: true,
  };
}

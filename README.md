# luma-mcp-server

A local stdio MCP server (Bun + TypeScript) for the Luma API.

## Features

- List upcoming events
- Fetch one paginated events page
- Fetch all events across all pages
- Search events by Luma link
- Create event (including `visibility: "private"`)
- Update event details
- Add guests to event by email

## Requirements

- Bun
- Luma API key (`x-luma-api-key`)

## Install

```bash
bun install
```

## Run Locally

```bash
bun path/index.ts <api-key>
```

## Tools

- `list_upcoming_events`
- `list_events_paginated`
- `fetch_all_events`
- `search_events_by_luma_link`
- `create_event`
- `update_event`
- `add_guests_to_event`

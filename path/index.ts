import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createLumaMcpServer } from "../lib/mcp/server";

const apiKey = process.argv[2];

if (!apiKey || apiKey.trim().length === 0) {
  console.error("Usage: bun path/index.ts <api-key>");
  process.exit(1);
}

const server = createLumaMcpServer(apiKey);
const transport = new StdioServerTransport();

await server.connect(transport);

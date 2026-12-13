#!/usr/bin/env node
// XALEN Ephemeris MCP server (stdio). Offline: it opens no network connection, reads no key and writes no file.
import { createRequire } from 'node:module';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ANNOTATIONS, TOOLS, call } from './lib/tools.js';

const { version } = createRequire(import.meta.url)('./package.json');

const server = new McpServer({ name: 'xalen-ephemeris', version });

for (const tool of TOOLS) {
  server.registerTool(
    tool.name,
    { title: tool.title, description: tool.description, inputSchema: tool.inputSchema, annotations: ANNOTATIONS },
    async (args) => call(tool, args),
  );
}

await server.connect(new StdioServerTransport());

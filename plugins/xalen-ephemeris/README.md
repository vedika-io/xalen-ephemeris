# XALEN Ephemeris plugin

For Claude Code, Codex and Grok Build. It gives the assistant exact sky calculations and teaches it to write
code with [XALEN Ephemeris](https://github.com/vedika-io/xalen-ephemeris). No API key, no account.

## What is inside

- A local MCP server ([`@xalen/ephemeris-mcp`](https://github.com/vedika-io/xalen-ephemeris/tree/main/integrations/ephemeris-mcp)):
  planet positions, birth chart, panchang, Vimshottari dasha, divisional charts, Ashtakoota matching.
- Skill `xalen-ephemeris`: how to answer chart questions and how to use the Python, Rust and JavaScript packages.
- Skill `migrate-from-pyswisseph`: move Python code over, with the gaps stated first.

Needs Node.js 20 or newer.

## Install

Claude Code:

```
/plugin marketplace add vedika-io/xalen-ephemeris
/plugin install xalen-ephemeris@xalen
```

Codex:

```
codex plugin marketplace add vedika-io/xalen-ephemeris
```

then install **XALEN Ephemeris** from `/plugins`.

Grok Build:

```
grok plugin marketplace add vedika-io/xalen-ephemeris
grok plugin install xalen-ephemeris
```

## Try it

- "Cast a sidereal chart for 15 June 1990, 2:30 pm, Delhi."
- "What is the panchang for tomorrow at 6 am in Mumbai?"
- "Move my pyswisseph code to XALEN Ephemeris."

## Network and privacy

The first start downloads the pinned package `@xalen/ephemeris-mcp@0.1.0` from the npm registry. The server
itself opens no network connection, reads no files and stores nothing. What your assistant does with the
conversation is covered by that assistant's privacy terms. Privacy policy: <https://xalen.io/privacy>.

## Licence and support

Apache-2.0. Issues: <https://github.com/vedika-io/xalen-ephemeris/issues>.
Calculations are astronomy and classical astrological rules, not predictions or advice.

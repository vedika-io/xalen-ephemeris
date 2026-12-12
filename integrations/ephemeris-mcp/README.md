# XALEN Ephemeris MCP server

Gives an AI assistant exact sky calculations: planet positions, birth charts, panchang, Vimshottari dasha,
divisional charts and Ashtakoota matching. It runs on your machine, needs **no API key**, and opens **no network
connection** once installed. The astronomy is [XALEN Ephemeris](https://github.com/vedika-io/xalen-ephemeris)
(Apache-2.0), used through its WebAssembly build.

## Use

Needs Node.js 20 or newer.

```json
{
  "mcpServers": {
    "xalen-ephemeris": {
      "command": "npx",
      "args": ["-y", "@xalen/ephemeris-mcp@0.1.0"]
    }
  }
}
```

Claude Code:

```bash
claude mcp add xalen-ephemeris -- npx -y @xalen/ephemeris-mcp@0.1.0
```

## Tools

All are read-only calculations.

| Tool | Returns |
|---|---|
| `ephemeris_positions` | Longitude, latitude, speed, retrograde; nakshatra and pada when sidereal |
| `ephemeris_chart` | Ascendant, midheaven, house cusps, each planet's house |
| `ephemeris_panchang` | Tithi, nakshatra, yoga, karana, weekday |
| `ephemeris_dasha` | Vimshottari mahadashas, optionally antardashas |
| `ephemeris_divisional` | Sign of each planet in D1 to D60 |
| `ephemeris_matching` | Ashtakoota score out of 36 |

## Examples to try

- "Cast a sidereal chart for 15 June 1990, 2:30 pm, Delhi."
- "What is the panchang for tomorrow morning in Mumbai?"
- "Which mahadasha is running for someone born 3 November 1992 at 8:15 am in Chennai?"

## Time zones

Give either an offset (`1990-06-15T14:30:00+05:30`) or an IANA zone name (`Asia/Kolkata`). A local time that
daylight saving skipped or repeated is refused with a message, not guessed.

## Privacy

The server reads no files, stores nothing and sends nothing. What your assistant does with the answers is covered
by that assistant's own privacy terms. Installing with `npx` downloads the package from the npm registry.

## Limits

Calculations are astronomical positions and classical astrological rules. They are not predictions or advice.
Accuracy figures for the engine are in the
[XALEN Ephemeris accuracy notes](https://github.com/vedika-io/xalen-ephemeris/blob/main/docs/ACCURACY.md).
The panchang weekday is the civil weekday at Greenwich for the instant given, not the sunrise-based day.

## Problems

Open an issue at <https://github.com/vedika-io/xalen-ephemeris/issues>.

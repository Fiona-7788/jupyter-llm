# Figma bridge

This is a development plugin, not a published Figma plugin. It renders the shared JSON spec into editable Figma nodes using the Figma Plugin API.

1. In Figma Desktop, import the development plugin from `figma-plugin/manifest.json`. If Figma requires a generated plugin ID, keep that ID and retain the other manifest fields.
2. Run the plugin in a Figma file.
3. Click **Fetch latest spec**, then **Render in Figma** for the original exploration screen.
4. Click **Fetch 4 iterations**, then **Render in Figma** for the four alternatives.
5. Click **Render storyboards** to create four sections with five linked workflow frames each.

The plugin creates or reuses a page named `AI-first / Experiment` before rendering. This keeps generated experiment artifacts separate from the existing team-library page; the library page is not modified by rendering.

The current plugin bundles the saved specifications, so no bridge server, MCP connection, or localhost permission is required to render the saved experiment.

The generated frames are named `AI-first / Iteration 01 — Inline companion` and so on. Re-rendering replaces prior frames whose names start with `AI-first / Iteration`.

Storyboard sections are named `AI-first / Storyboard 01 — Inline companion` and contain five frames: notebook entry, intent stated, plan reviewed, execution approved, and result inspected. Consecutive frames are connected with click-to-navigate prototype reactions.

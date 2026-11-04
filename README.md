# AI-First Notebook

An experimental research prototype for exploring an AI-first computational notebook.

The repository currently contains two surfaces driven by the same interface specification:

- `jupyter_ai_first/`: a small notebook-side assistant with plan, approval, execution, and rendering primitives.
- `jupyter_ai_first/mvc.py`: the MVC implementation of the global-prompt branching condition; its model records state/events, its view renders branch cards, and its controller binds notebook actions.
- `jupyter_ai_first/providers.py`: the provider-independent structured proposal boundary for the deterministic baseline and OpenAI-compatible LLM endpoints.
- `figma-plugin/`: a development Figma plugin that turns the shared spec into editable Figma frames.
- `shared/ai_first_spec.json`: the first screen specification to use as our design source of truth.
- `shared/figma_reference.json`: the visual reference extracted from the accessible team library.
- `shared/ai_first_iterations.json`: four alternative notebook/LLM interaction models for the first UI experiment.
- `scripts/bridge_server.py`: a local read-only bridge that lets the Figma plugin fetch the latest spec.
- `figma_api/` and `scripts/figma_rest.py`: environment-based Figma REST integration for inspecting files and posting explicit comments.
- `notebooks/ai_first_blank.ipynb`: the primary empty entry condition; the global prompt appears before any notebook cells.
- `notebooks/ai_first_walkthrough.ipynb`: a runnable research appendix containing the earlier cell-based walkthrough.
- `RESEARCH_PROTOCOL.md`: the PhD-oriented research question, conditions, event schema, and evaluation measures.
- `deploy/rhoai/`: isolated OpenShift build and Notebook manifests for the verified RHOAI CPU workbench.

## Quick start

In Figma Desktop, import the development plugin from `figma-plugin/manifest.json`, then run it in a file. The plugin bundles the saved specifications and does not require a bridge server, MCP connection, or localhost permission.

Rendered experiment artifacts are placed on a dedicated Figma page named `AI-first / Experiment`, so the existing team-library page remains unchanged. **Render in Figma** creates the four overview alternatives; **Render storyboards** creates the five-step, click-through workflows for each alternative.

For contributors, the complete notebook interaction can be tested locally
without OpenShift, Quay, or model credentials. The local control condition
uses the same JupyterLab extension and native-cell surface:

```bash
make local-setup
make test
make local
```

See [Local development](docs/LOCAL_DEVELOPMENT.md) for the deterministic
control condition, optional OpenAI-compatible endpoint, extension rebuild loop,
and contributor boundaries. OpenShift is required only for RHOAI image,
inference-route, and deployed end-to-end validation.

## Figma REST API integration

Set a new, least-privileged token locally. Do not pass it as a command-line argument or send it in chat:

```bash
export FIGMA_ACCESS_TOKEN='your-new-token'
python3 scripts/figma_rest.py me
python3 scripts/figma_rest.py team-files 1684836368137311654
python3 scripts/figma_rest.py metadata 'https://www.figma.com/design/<file-key>/...'
python3 scripts/figma_rest.py file 'https://www.figma.com/design/<file-key>/...'
```

If the workspace process does not inherit your shell environment, create a local `.env` file at the repository root instead. It is gitignored; never send its contents in chat:

```text
FIGMA_ACCESS_TOKEN=your-new-token
```

The client supports file/node inspection, rendered image URLs, comments, and explicit comment posting. General canvas node creation remains in the Figma plugin because the REST API does not expose the same general document-editing surface as the Plugin API.

Set `AI_FIRST_MODEL_ENDPOINT`, `AI_FIRST_MODEL_NAME`, and
`AI_FIRST_MODEL_API_KEY` to enable a live OpenAI-compatible chat-completions
provider. For the RHOAI deployment, the endpoint is the existing MaaS route
documented in [docs/RHOAI_IMPLEMENTATION.md](docs/RHOAI_IMPLEMENTATION.md).
Without those runtime settings, the notebook uses a deterministic mock
response so the interface can still be evaluated reproducibly.

## Research prototype boundaries

This is intentionally not a full notebook replacement. The first slice tests the interaction model:

1. State an intent in natural language.
2. Inspect the AI's proposed plan.
3. Approve or revise the plan.
4. Receive a rendering and a documented trace.
5. Inspect implementation details only when needed.

The first design-space study renders four alternatives: an inline cell companion, a persistent sidecar copilot, an intent-first command bar, and an evidence/decision trace. Each alternative also has a five-state storyboard flow: notebook entry, intent stated, plan reviewed, execution approved, and result inspected.

The selected implementation unifies the LLM with the notebook interaction:
the LLM proposes multiple implementation branches, the notebook Model
preserves their cells and provenance, the Controller governs approval and
execution, and the Figma-derived View makes parallel experiments and their
outcomes visible. The branch count is not fixed at two: one selected input
context can fan out to N branches, and the controller can execute all of them
or a selected subset in isolated kernels. The default control surface only
records a proposed run.
The primary visual condition is a JupyterLab prebuilt extension: it presents a
global prompt over an empty notebook, shows a thinking state after submission,
then materializes prompt-derived cells and parallel implementation branches.
The explicit notebook treatment `assistant.branch_widget(execute_generated=True,
parallel_branches=True)` remains available for model/controller testing; it is
not the entry condition for the user-experience experiment.

## Strategic direction

The UI exploration now targets the RHOAI core **Jupyter | CPU | Python 3.12** Workbench + Runtime image. Its primary differentiator is supporting multiple implementation-rendering branches within one notebook, with preserved intent, plans, outputs, provenance, and comparison. See [RESEARCH_STRATEGIC_DIRECTION.md](RESEARCH_STRATEGIC_DIRECTION.md) for the deployment, evaluation, and migration constraints created by the RHOAI notebook-image deprecation plan.

The research protocol for the runnable experiment is documented in
[RESEARCH_PROTOCOL.md](RESEARCH_PROTOCOL.md). The current cluster deployment
uses the RHOAI 3.5 **Jupyter | Minimal | CPU | Python 3.12** image verified in
[docs/RHOAI_IMPLEMENTATION.md](docs/RHOAI_IMPLEMENTATION.md).

## Operating model

`jupyter-llm` is the canonical workspace for the prototype. Local execution is
a supported deterministic control condition for contributor development and
interaction evaluation. OpenShift AI is the deployment and live-provider
validation environment. The current research condition is the minimalist
global-prompt storyboard: the prompt materializes inspectable cells one at a
time, followed by explicit approval, localized refinement, selection, and fork
actions. GitHub publication is milestone-based and manual; the project is not
pushed automatically.

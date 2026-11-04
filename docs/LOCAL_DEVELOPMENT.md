# Local contributor workflow

OpenShift is not required to develop or evaluate the notebook interaction.
The repository supports a local deterministic control condition that exercises
the same JupyterLab extension, native-cell surface, global supervisor flow,
cell companions, review boundary, and branch rendering without cluster access.

## One-time setup

From the repository root:

```bash
make local-setup
```

This creates a gitignored `.venv`, installs the package and notebook
dependencies, installs the labextension's JavaScript dependencies, builds the
extension, and registers it in the local JupyterLab installation.

## Run the local control condition

```bash
make test
make local
```

The blank notebook opens at `notebooks/ai_first_blank.ipynb`.

The deterministic provider is deliberately safe and reproducible:

- greetings remain conversational and create no cells;
- a concrete request asks for approval before proposing the next cell;
- cells are materialized one at a time;
- the cell companion can be opened, queried, and shown a refinement preview;
- **APPLY REVISION** and **DISCARD** exercise the approval boundary;
- explicit comparison requests render the multi-branch decision-tree surface.

The deterministic provider is a control condition, not a substitute for model
quality. Its refinement response intentionally leaves code unchanged. This
allows contributors to test the interaction and safety boundary without
pretending that a local mock is an LLM.

## Run with a local or remote compatible model

Any OpenAI-compatible chat-completions endpoint can be used. Export values in
your shell or place them in the gitignored root `.env` file; never commit
credentials:

```bash
export AI_FIRST_MODEL_ENDPOINT='https://example.invalid/v1'
export AI_FIRST_MODEL_NAME='your-model-name'
export AI_FIRST_MODEL_API_KEY='your-local-or-runtime-key'
make local-live
```

The portability contract is intentionally small: the endpoint must accept a
chat-completions request, the configured model name, and the notebook's text
and JSON prompts. `AI_FIRST_JSON_MODE=auto` requests native JSON mode when
available and retries without that optional hint when an otherwise compatible
endpoint rejects it. Set `AI_FIRST_JSON_MODE=off` for a server that does not
recognize the parameter. The provider still parses and validates every
structured response before the notebook can change.

For a local model server, the endpoint can point to its localhost URL. For the
RHOAI experiment, use the endpoint and runtime credential supplied by the
cluster administrator. The local code path is the same provider contract; only
the endpoint and credential boundary change.

If the provider is unavailable, live mode reports the failure and does not
create notebook cells. It never silently falls back to the deterministic
workflow.

## Editing the extension

After changing TypeScript or CSS:

```bash
make local-build
make local
```

The extension source is in `labextension/src/index.ts` and
`labextension/style/index.css`. Python provider and notebook logic is under
`jupyter_ai_first/`. Run `make test` before opening a pull request.

## Contributor boundaries

Local contributors do not need an OpenShift login, a Quay credential, a Figma
token, or the production model-serving endpoint for deterministic UI work.
Cluster access is needed only when validating the RHOAI image, dedicated
inference route, or deployed end-to-end condition. Deployment credentials are
runtime-only and are not part of the repository.

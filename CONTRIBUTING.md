# Contributing to AI-First Notebook

This repository is a research prototype exploring a Jupyter-native global
supervisor and localized cell companions. Contributions should preserve
ordinary Jupyter execution, editing, output, and provenance semantics.

## Development loop

1. Read `RESEARCH_PROTOCOL.md` and `docs/KAGGLE_NOTEBOOK_CADENCE.md`.
2. Make the smallest change that supports the current research condition.
3. Run `pytest -q` from the repository root.
4. For labextension changes, run `npm run build:lib` from `labextension/` and
   rebuild the bundled labextension before changing the container image.
5. Record meaningful interaction or evaluation changes in `RESEARCH_JOURNAL.md`.

Do not commit model credentials, OpenShift tokens, Figma tokens, `.env` files,
cluster Secrets, or generated dependency directories. Runtime credentials are
provided through OpenShift Secrets. The RHOAI deployment is described in
`deploy/rhoai/`.

The global supervisor owns sequence and approval. A localized cell agent owns
the executable content for its cell. New behavior must not create fabricated
cells or canned responses when the live provider is unavailable.

# Kaggle-backed notebook cadence

Kaggle is a useful source of reproducible data-science tasks, datasets, and
reference notebooks. It is not the source of truth for Jupyter semantics. The
source of truth for this project is a notebook execution rubric that every
generated workflow must make inspectable.

## Canonical cadence

Every pipeline request should be decomposed into small, reviewable stages:

1. **Provenance** — identify the dataset handle and pinned version, or state
   that the notebook is using an existing in-memory object.
2. **Context inspection** — inspect shape, schema, sample rows, missingness,
   and basic quality concerns before modeling.
3. **Task contract** — identify the target, features, task type, metric, and
   evaluation assumptions.
4. **Split and preparation** — create a reproducible holdout and reusable
   preprocessing without leaking test information.
5. **Baseline** — establish one understandable reference implementation.
6. **Decision point** — expose parallel branches only when the user asks to
   compare alternatives; otherwise continue sequentially.
7. **Evaluation** — run comparable alternatives against the same protocol and
   render metrics, errors, and assumptions.
8. **Inspection and conclusion** — preserve outputs, provenance, limitations,
   and the next recommended notebook action.

The global supervisor owns the order and approval boundary. A localized cell
agent owns the executable content for its stage. Each cell must declare its
inputs, outputs, dependencies, specialist role, and report target. The current
kernel remains the execution authority.

## Kaggle integration boundary

The prompt may name a Kaggle dataset using its stable handle, for example
`owner/dataset/versions/3`. A future provenance cell can use `kagglehub` to
retrieve that exact version into the notebook workspace after explicit user
approval. The workflow must record the handle, version, retrieval timestamp,
and resulting local artifact; it must not silently download arbitrary data.

Kaggle's official tooling supports versioned dataset downloads through
`kagglehub.dataset_download(...)` and the Kaggle CLI supports dataset and
notebook discovery. See the [kagglehub documentation](https://github.com/Kaggle/kagglehub)
and [Kaggle's API guide](https://www.kaggle.com/getting-started/524433).

This gives us a stable evaluation substrate: the same dataset version and
cadence rubric can be used to compare the ordinary Jupyter experience with the
AI-first supervisory/cell-companion experience.

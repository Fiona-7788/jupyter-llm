# AI-first Notebook research protocol

## Purpose

This protocol defines how the runnable RHOAI artifact will be evaluated as a
PhD research prototype. It keeps the UI contribution, model-serving behavior,
and notebook execution behavior analytically separable.

## Research question

How should an LLM be embedded in a Jupyter notebook so that natural-language
intent can generate inspectable implementation cells and multiple decision
branches without reducing user control, provenance, or reproducibility?

## Primary hypothesis

A minimalist global prompt with visible generated cells and explicit branches
will support exploration of alternative implementations more effectively than a
single opaque AI response, because users can inspect, compare, approve, select,
and fork each implementation in notebook context.

## Conditions

1. **Baseline:** ordinary Jupyter notebook interaction without AI-generated
   branches.
2. **Plan-first:** prompt → proposed plan → approval → result trace.
3. **Global-prompt branching:** prompt → generated cells → multiple branches →
   approval → selection/fork.
4. **Model-serving variant:** condition 3 with a remote RHOAI-served model and
   separately recorded inference latency.

The current cluster deployment instantiates condition 3. It is not yet an
evaluation result; it is the implementation and instrumentation stage.

The canonical source workspace is `jupyter-llm`. All implementation testing
for this condition is performed from the deployed OpenShift AI workbench;
local runs are validation aids only. GitHub publication occurs manually at
research milestones selected by the investigator.

## Artifact boundary

- **Workbench:** RHOAI 3.5 Jupyter Minimal CPU Python 3.12 image plus the
  `jupyter-ai-first` package.
- **Interaction:** `assistant.branch_widget()`.
- **State model:** `BranchExperiment`, `ImplementationBranch`, and
  `GeneratedCell`.
- **MVC implementation:** `BranchNotebookModel`, `BranchNotebookView`, and
  `BranchNotebookController` in `jupyter_ai_first/mvc.py`.
- **LLM boundary:** `LLMProvider`, `DeterministicProvider`, and
  `OpenAICompatibleProvider` in `jupyter_ai_first/providers.py`.
- **Execution boundary:** no generated code runs before explicit approval.
- **Inference boundary:** optional OpenAI-compatible endpoint configured by
  environment/secret, not hard-coded into the image.

## Event schema

Each study run should be serializable as JSON with:

```json
{
  "run_id": "...",
  "condition": "global-prompt-branching",
  "image_digest": "...",
  "model": "...",
  "provider": "...",
  "provider_latency_ms": 0,
  "provider_fallback": false,
  "prompt": "...",
  "events": [
    {"type": "prompt_submitted", "at": "..."},
    {"type": "cells_proposed", "at": "...", "branch_ids": ["..."]},
    {"type": "approved", "at": "..."},
    {"type": "branch_selected", "at": "...", "branch_id": "..."},
    {"type": "branch_forked", "at": "...", "parent_id": "..."}
  ]
}
```

## Evaluation measures

### Performance

- prompt-to-first-cell latency;
- prompt-to-complete-branch-graph latency;
- approval-to-result latency;
- model-serving latency separated from UI rendering latency;
- CPU and memory use of the workbench.

### Human-centered outcomes

- ability to explain what each branch does;
- ability to identify which code has or has not executed;
- ability to reproduce a selected branch;
- ability to revise or fork without losing the original intent;
- perceived control, transparency, and cognitive load.

### Operational fit

- startup success on the supported RHOAI CPU image;
- custom-image build reproducibility;
- behavior when the model endpoint is unavailable;
- compatibility with disconnected or restricted environments;
- migration behavior when RHOAI changes its default image set.

## Reproducibility requirements

Record the OpenShift/RHOAI versions, image digests, package lock or package
versions, notebook artifact, prompt set, model name/endpoint class, hardware
profile, and event trace for every reported run. Never include API tokens in
the notebook, image, source tree, or research dataset.

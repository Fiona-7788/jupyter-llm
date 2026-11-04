# RHOAI implementation path

## Verified production target (2026-10-21)

The supplied production cluster reports:

- OpenShift `4.21.8`
- RHOAI operator `rhods-operator.3.5.0` on the `stable-3.x` channel
- DataScienceCluster `default-dsc`: `Ready`

Its recommended ImageStream is `redhat-ods-applications/s2i-minimal-notebook`,
tag `3.5`, annotated:

```text
Jupyter | Minimal | CPU | Python 3.12
Python 3.12 · JupyterLab 4.6
```

For a custom image build, use the canonical source-manifest reference:

```text
registry.redhat.io/rhoai/odh-workbench-jupyter-minimal-cpu-py312-rhel9@sha256:4e0c3457dc3d9fd552a367f0d17f838e7021f0b479a0a1f4bfeacb7fda6375e0
```

The cluster imported amd64 image resolves to:

```text
registry.redhat.io/rhoai/odh-workbench-jupyter-minimal-cpu-py312-rhel9@sha256:625d94dbd11328cbd5d23570a921e6ada0b010700b78258890beeb8e3a3655c3
```

Use the first reference in `FROM` for a portable manifest selection. Use the
second only when deliberately pinning the cluster’s imported amd64 artifact.
The [Containerfile](../Containerfile.rhoai-cpu) defaults to the first.

The user-supplied RHOAI 3.6 announcement describes the successor naming as
**Jupyter | CPU | Python 3.12 — Workbench + Runtime**. The Red Hat catalog
lists a 3.6 early-access image, but this production cluster is still on 3.5;
we should not build against a 3.6 image until the target cluster is upgraded
and its ImageStream is verified.

The first custom image should be thin. It needs the notebook package and the
configuration required to reach an approved model-serving endpoint, but it
should not bundle CUDA, ROCm, PyTorch, TensorFlow, or a local foundation model.

## Dedicated inference stack for the end-to-end test

The notebook uses the same RHOAI model-serving platform, but the research
condition now has its own `LLMInferenceService` rather than sharing the
existing team service. The dedicated service is Ready:

```text
Project: ai-first-notebook
Model:   ai-first-granite-31-8b-lab-v1
Route:   https://maas.apps.ocp-gb.ibm.redhataicatalyst.com/ai-first-notebook/ai-first-granite-31-8b-lab-v1/v1
API:     OpenAI-compatible Responses/Chat Completions
```

The service is GPU-backed independently of the notebook workbench. That is
intentional: the CPU workbench remains the supported, low-dependency home for
the Jupyter UI and kernel, while inference hardware can scale separately. The
dedicated service uses the approved Granite model artifact but has its own
model pod, scheduler, route, model identity, and lifecycle. The shared MaaS
gateway is only the supported ingress and authentication layer.

The MaaS gateway requires an approved OpenShift identity or an `sk-oai-*` API
key; credentials must be injected through a namespace Secret or RHOAI
connection, never committed to this repository.

The provider boundary maps directly to this service, but does not depend on
Granite-specific code:

```text
AI_FIRST_MODEL_ENDPOINT=https://maas.apps.ocp-gb.ibm.redhataicatalyst.com/ai-first-notebook/ai-first-granite-31-8b-lab-v1/v1
AI_FIRST_MODEL_NAME=ai-first-granite-31-8b-lab-v1
AI_FIRST_MODEL_API_KEY=<injected-at-runtime>
```

The deterministic provider remains the default until the endpoint and
credential are explicitly configured. This preserves a reproducible control
condition while allowing the same Figma-derived View and notebook Controller
to be tested against the live RHOAI model.

For this project, the dedicated service manifest is
`deploy/rhoai/inference.yaml`. It creates a separate
`ai-first-granite-31-8b-lab-v1` `LLMInferenceService` in the project namespace,
using one GPU and the same approved Granite model artifact. The shared MaaS
gateway is retained as the supported ingress/authentication layer; the
inference workload itself is not shared with `aramco-demo`.

Access is isolated through `deploy/rhoai/maas-subscription.yaml`, which grants
the project user `JayDi11a` access only to this model with a 100,000-token
hourly limit. It does not reuse or modify the existing `catalyst-team` model
subscription.

The gateway authorization is explicitly registered in
`deploy/rhoai/maas-auth-policy.yaml`, which grants only `JayDi11a` access to
the dedicated model identity.

## Responsibility split

| Concern | First home | Why |
| --- | --- | --- |
| Global prompt and generated-cell UI | CPU workbench | UI and orchestration are not inherently GPU workloads |
| Plan/code generation | RHOAI model-serving endpoint | Keeps model hardware independently scalable |
| Selected-cell execution | Current notebook kernel | Preserves Jupyter semantics and approval boundary |
| Parallel branch execution | One isolated Jupyter kernel per branch | Allows independent experiments without sharing mutable kernel state |
| Heavy branch workload | Branch-selected runtime/profile | Adds acceleration only where measurement justifies it |
| Trace, provenance, compare, fork | Notebook-side package/server layer | Must remain visible and reproducible with every branch |

## Proposed environment contract

The notebook prototype should use an OpenAI-compatible endpoint contract so the
model-serving implementation can change without changing the UI experiment:

```text
AI_FIRST_MODEL_ENDPOINT=https://<rhoai-model-route>/v1
AI_FIRST_MODEL_NAME=<served-model-name>
AI_FIRST_MODEL_API_KEY=<workbench-secret-or-token>
```

The endpoint is optional during local prototyping. Without it, the deterministic
mock path remains available for Figma and interaction studies.

## Model portability evaluation

Granite is the current RHOAI deployment condition, not the notebook's model
contract. The UI, controller, cell contract, workflow validation, and branch
model are provider-independent. A second model can be evaluated by changing
only `AI_FIRST_MODEL_ENDPOINT`, `AI_FIRST_MODEL_NAME`, and the runtime
credential, provided the endpoint supports chat completions and can return the
required JSON objects. The adapter automatically retries without the optional
JSON-mode request when a compatible endpoint rejects `response_format`.

Each candidate model should be evaluated against the same prompt suite and
notebook context, recording conversational compliance, valid one-cell plans,
cell-contract validity, refinement safety, latency, and branch-proposal
quality. A model that cannot satisfy the structured provider contract should be
added through a provider adapter rather than changing the notebook View.

## Decision gate for an accelerator image

Move a branch or workbench to an AIPCC accelerator base only if one of these is
demonstrated:

- inference must run locally inside the workbench;
- branch execution uses accelerator-specific libraries or hardware;
- measured latency fails the experiment’s target and model serving cannot meet it;
- the branch’s data workload is materially GPU-bound.

Until then, a CPU workbench plus GPU-backed model serving is the shortest path
to a working, supportable prototype.

## Immediate engineering sequence

1. Validate the branch data model in the local notebook.
2. Add a notebook-native rendering for prompt → plan → cells → branches.
3. Measure prompt-to-plan, first-cell, branch-materialization, and execution
   latency with the mock endpoint and then with the RHOAI endpoint.
4. Build the thin custom workbench image from the verified 3.5 base; when the
   cluster moves to RHOAI 3.6, re-run the ImageStream verification and override
   `BASE_IMAGE` with the new production digest.
5. Compare JupyterLab extension, server extension, and notebook-package
   delivery against the same branch model.

The repository includes [Containerfile.rhoai-cpu](../Containerfile.rhoai-cpu)
as the thin-image starting point, with the verified 3.5 source digest as its
default.

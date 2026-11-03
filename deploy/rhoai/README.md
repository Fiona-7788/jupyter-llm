# RHOAI deployment

This directory deploys the AI-first notebook into an isolated
`ai-first-notebook` project. It does not modify the existing `rhods-notebooks`
project or any existing workbench.

The deployment order is:

1. Apply `project.yaml`.
2. Apply `project-access.yaml` for the intended dashboard user.
3. Label the namespace for the shared RHOAI inference gateway:
   `oc label namespace ai-first-notebook maas.opendatahub.io/gateway-access=true --overwrite`.
4. Create the namespace-scoped `ai-first-model-registry` connection Secret from
   an approved model-registry connection; do not commit its value.
5. Apply `inference.yaml` and wait for the dedicated `LLMInferenceService` to
   become Ready.
6. Apply `maas-model-ref.yaml` and wait for it to become Ready.
7. Apply `maas-subscription.yaml` and wait for it to become Active.
8. Apply `maas-auth-policy.yaml` and wait for it to become Active.
9. Apply `imagestream.yaml` and `buildconfig.yaml`.
10. Start a binary build from the repository root.
11. Apply `pvc.yaml` and `notebook.yaml` after the image build succeeds.

The notebook exposes the minimalist global-prompt UI through
`assistant.branch_widget()`. The model endpoint remains optional; the
deterministic branch prototype works without a model and can later use the
RHOAI model-serving environment contract documented in
`docs/RHOAI_IMPLEMENTATION.md`. The safe default records execution without
running generated code. The explicit notebook-native treatment is
`assistant.branch_widget(execute_generated=True)`. To compare branches in
parallel, use `assistant.branch_widget(execute_generated=True,
parallel_branches=True)`; this starts one isolated Jupyter kernel per branch.

The dedicated inference manifest deploys a separate `LLMInferenceService` for
this project. It uses the same approved Granite model artifact as the existing
cluster service, but has its own model pod, scheduler, route, model identity,
and lifecycle. The shared MaaS gateway is only the supported ingress and
authentication layer.

The connection Secret is intentionally not represented as YAML in this
repository. A cluster administrator should create it from the approved
registry connection, for example by copying the existing hidden URI
connection into this namespace under the name `ai-first-model-registry`
without printing or committing its value.

`maas-subscription.yaml` grants only `JayDi11a` access to this project’s model,
with a 100,000-token hourly limit. It does not modify the existing
`catalyst-team` subscription.

`buildconfig.yaml` publishes a project-local fallback image. The canonical
publication target for this project is the dedicated Quay repository
`rh-ee-gtrotman/ai-first-notebook`; `buildconfig-quay.yaml` publishes to it
using the namespace-scoped `quay-push` secret. The secret is created at deploy
time from the local container credential and is never committed. The Notebook
manifest consumes the resulting Quay image by immutable digest.

The namespace carries `opendatahub.io/dashboard=true`, so it appears in the
normal RHOAI Projects view. After signing in as the bound user, use
**Projects → AI-first Notebook → Workbenches** and open the Jupyter workbench.
The same workbench is also reachable through its RHOAI notebook path:
`/notebook/ai-first-notebook/ai-first-notebook/lab`. The startup init container
seeds `ai_first_walkthrough.ipynb` into the persistent JupyterLab workspace so
it appears in the normal file browser.

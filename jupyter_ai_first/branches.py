"""Inspectable branch primitives for the AI-first notebook experiment.

This module deliberately models the interaction before it chooses a JupyterLab
extension or a particular model provider. It gives the Figma storyboards and
the notebook prototype the same vocabulary: a prompt becomes an experiment,
an experiment contains implementation branches, and a branch contains
generated cells with explicit dependencies and status.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from typing import Any, Literal


CellStatus = Literal["proposed", "approved", "running", "complete", "error"]
BranchStatus = Literal["proposed", "selected", "archived"]


@dataclass
class GeneratedCell:
    """A cell created from the approved intent, not an opaque chat message."""

    id: str
    title: str
    purpose: str
    code: str
    depends_on: list[str] = field(default_factory=list)
    status: CellStatus = "proposed"
    output_summary: str | None = None
    agent_role: str = "Notebook specialist"
    inputs: list[str] = field(default_factory=list)
    outputs: list[str] = field(default_factory=list)
    reports_to: str = "global-supervisor"


@dataclass
class ImplementationBranch:
    """One independently inspectable implementation of the same request."""

    id: str
    label: str
    hypothesis: str
    cells: list[GeneratedCell] = field(default_factory=list)
    status: BranchStatus = "proposed"
    parent_id: str | None = None

    def cell(self, cell_id: str) -> GeneratedCell:
        for cell in self.cells:
            if cell.id == cell_id:
                return cell
        raise KeyError(f"Unknown cell {cell_id!r} in branch {self.id!r}")


@dataclass
class BranchExperiment:
    """A complete prompt-to-branches trace suitable for notebook rendering."""

    request: str
    branches: list[ImplementationBranch]
    selected_branch_id: str | None = None
    approved: bool = False
    created_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

    @classmethod
    def mock(cls, request: str) -> "BranchExperiment":
        """Create a deterministic multi-branch baseline for UI prototyping.

        The fixture is intentionally small and stable for tests; production
        proposals may contain any number of branches greater than one.
        """

        shared = GeneratedCell(
            id="context",
            title="Inspect notebook context",
            purpose="The shared workflow has prepared X_train, X_test, y_train, and y_test before this decision point.",
            code="# Branches begin after the shared preprocessing cells.\n# X_train, X_test, y_train, and y_test are already available.",
            agent_role="Branch context specialist",
            inputs=["X_train", "X_test", "y_train", "y_test", "preprocessor"],
            outputs=["branch context report"],
        )
        compact = ImplementationBranch(
            id="branch-a",
            label="Compact comparison",
            hypothesis="A small, fast implementation gives the clearest first signal.",
            cells=[
                shared,
                GeneratedCell(
                    id="compare",
                    title="Train logistic regression",
                    purpose=f"Evaluate a transparent baseline implementation for: {request}",
                    code=(
                        "from sklearn.linear_model import LogisticRegression\n"
                        "from sklearn.pipeline import Pipeline\n\n"
                        "logistic_model = Pipeline([\n"
                        "    ('preprocess', preprocessor),\n"
                        "    ('model', LogisticRegression(max_iter=1000)),\n"
                        "])\n"
                        "logistic_model.fit(X_train, y_train)\n"
                        "logistic_score = logistic_model.score(X_test, y_test)\n"
                        "logistic_score"
                    ),
                    agent_role="Linear modeling specialist",
                    inputs=["preprocessor", "X_train", "y_train"],
                    outputs=["logistic_score"],
                    depends_on=["context"],
                ),
            ],
        )
        evidence = ImplementationBranch(
            id="branch-b",
            label="Evidence-rich analysis",
            hypothesis="A more explicit implementation makes assumptions and evidence easier to inspect.",
            cells=[
                GeneratedCell(
                    id="context-b",
                    title="Reuse notebook context",
                    purpose="Use the shared split and preprocessing contract without changing upstream cells.",
                    code="# Shared variables from the sequential workflow are ready.\n# X_train, X_test, y_train, and y_test are already available.",
                    agent_role="Branch context specialist",
                    inputs=["X_train", "X_test", "y_train", "y_test", "preprocessor"],
                    outputs=["branch context report"],
                ),
                GeneratedCell(
                    id="evidence",
                        title="Train random forest",
                        purpose=f"Compare a nonlinear implementation using the same prepared split: {request}",
                        code=(
                            "from sklearn.ensemble import RandomForestClassifier\n"
                            "from sklearn.pipeline import Pipeline\n\n"
                            "forest_model = Pipeline([\n"
                            "    ('preprocess', preprocessor),\n"
                            "    ('model', RandomForestClassifier(n_estimators=200, random_state=42)),\n"
                            "])\n"
                            "forest_model.fit(X_train, y_train)\n"
                            "forest_score = forest_model.score(X_test, y_test)\n"
                            "forest_score"
                        ),
                        agent_role="Tree modeling specialist",
                        inputs=["preprocessor", "X_train", "y_train"],
                        outputs=["forest_score"],
                    depends_on=["context-b"],
                ),
            ],
        )
        tree = ImplementationBranch(
            id="branch-c",
            label="Decision tree",
            hypothesis="A shallow tree tests whether a transparent nonlinear split improves the same holdout score.",
            cells=[
                GeneratedCell(
                    id="context-c",
                    title="Reuse notebook context",
                    purpose="Use the shared split and preprocessing contract without changing upstream cells.",
                    code="# Shared variables from the sequential workflow are ready.\n# X_train, X_test, y_train, and y_test are already available.",
                    agent_role="Branch context specialist",
                    inputs=["X_train", "X_test", "y_train", "y_test", "preprocessor"],
                    outputs=["branch context report"],
                ),
                GeneratedCell(
                    id="tree-model",
                    title="Train a decision tree",
                    purpose=f"Evaluate a transparent nonlinear implementation using the same prepared split: {request}",
                    code=(
                        "from sklearn.tree import DecisionTreeClassifier\n"
                        "from sklearn.pipeline import Pipeline\n\n"
                        "tree_model = Pipeline([\n"
                        "    ('preprocess', preprocessor),\n"
                        "    ('model', DecisionTreeClassifier(max_depth=4, random_state=42)),\n"
                        "])\n"
                        "tree_model.fit(X_train, y_train)\n"
                        "tree_score = tree_model.score(X_test, y_test)\n"
                        "tree_score"
                    ),
                    agent_role="Tree modeling specialist",
                    inputs=["preprocessor", "X_train", "y_train"],
                    outputs=["tree_score"],
                    depends_on=["context-c"],
                ),
            ],
        )
        return cls(request=request, branches=[compact, evidence, tree])

    def approve(self) -> "BranchExperiment":
        self.approved = True
        for branch in self.branches:
            for cell in branch.cells:
                cell.status = "approved"
        return self

    def select(self, branch_id: str) -> ImplementationBranch:
        branch = next((item for item in self.branches if item.id == branch_id), None)
        if branch is None:
            raise KeyError(f"Unknown branch {branch_id!r}")
        self.selected_branch_id = branch_id
        for item in self.branches:
            item.status = "selected" if item.id == branch_id else "proposed"
        return branch

    def fork(self, branch_id: str, *, label: str, hypothesis: str) -> ImplementationBranch:
        """Create a new branch without mutating the source branch's cells."""

        source = next((item for item in self.branches if item.id == branch_id), None)
        if source is None:
            raise KeyError(f"Unknown branch {branch_id!r}")
        copy_cells = [GeneratedCell(**asdict(cell)) for cell in source.cells]
        fork = ImplementationBranch(
            id=f"{branch_id}-fork-{len(self.branches) + 1}",
            label=label,
            hypothesis=hypothesis,
            cells=copy_cells,
            parent_id=branch_id,
        )
        self.branches.append(fork)
        return fork

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

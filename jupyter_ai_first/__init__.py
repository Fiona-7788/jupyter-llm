"""Notebook-side primitives for the AI-first notebook prototype."""

from .assistant import AIFirstAssistant, Plan, RunResult
from .branches import BranchExperiment, GeneratedCell, ImplementationBranch
from .execution import (
    BranchExecutor,
    ExecutionResult,
    IPythonKernelExecutor,
    KernelContext,
    JupyterBranchExecutor,
    KernelExecutor,
    RecordingExecutor,
    capture_ipython_context,
)
from .mvc import BranchNotebookController, BranchNotebookEvent, BranchNotebookModel, BranchNotebookView

__all__ = [
    "AIFirstAssistant",
    "BranchExperiment",
    "GeneratedCell",
    "ImplementationBranch",
    "ExecutionResult",
    "BranchExecutor",
    "KernelExecutor",
    "RecordingExecutor",
    "IPythonKernelExecutor",
    "KernelContext",
    "JupyterBranchExecutor",
    "capture_ipython_context",
    "BranchNotebookController",
    "BranchNotebookEvent",
    "BranchNotebookModel",
    "BranchNotebookView",
    "Plan",
    "RunResult",
]


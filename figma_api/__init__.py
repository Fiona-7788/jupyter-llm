"""Small, dependency-free Figma REST API client for local tooling."""

from .client import FigmaAPIError, FigmaClient, extract_file_key

__all__ = ["FigmaAPIError", "FigmaClient", "extract_file_key"]


"""Minimal Figma REST API client.

Credentials are intentionally read from the environment by default. This
module never persists or prints the access token.
"""

from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any, Mapping
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen


class FigmaAPIError(RuntimeError):
    """Raised when Figma returns an error or cannot be reached."""


def extract_file_key(value: str) -> str:
    """Extract a file key from a Figma URL or return an already-clean key."""

    candidate = value.strip()
    if re.fullmatch(r"[A-Za-z0-9]+", candidate):
        return candidate

    parsed = urlparse(candidate)
    parts = [part for part in parsed.path.split("/") if part]
    for marker in ("design", "file", "figjam"):
        if marker in parts:
            index = parts.index(marker)
            if index + 1 < len(parts):
                return parts[index + 1]
    raise ValueError("Expected a Figma file key or a /design/<file-key>/ URL")


class FigmaClient:
    """Client for read operations and explicit comment interaction."""

    def __init__(
        self,
        token: str | None = None,
        *,
        base_url: str = "https://api.figma.com",
        token_env: str = "FIGMA_ACCESS_TOKEN",
    ):
        _load_local_env()
        self._token = token or os.getenv(token_env)
        if not self._token:
            raise ValueError(
                f"Set {token_env} in the local environment; do not place a token in source files."
            )
        self.base_url = base_url.rstrip("/")

    def _request(
        self,
        method: str,
        path: str,
        *,
        query: Mapping[str, Any] | None = None,
        body: Mapping[str, Any] | None = None,
    ) -> Any:
        params = []
        for key, value in (query or {}).items():
            if value is None:
                continue
            if isinstance(value, bool):
                value = "true" if value else "false"
            params.append((key, value))
        url = f"{self.base_url}{path}"
        if params:
            url = f"{url}?{urlencode(params)}"

        payload = None
        headers = {"Accept": "application/json", "X-Figma-Token": self._token}
        if body is not None:
            payload = json.dumps(body).encode("utf-8")
            headers["Content-Type"] = "application/json"

        request = Request(url, data=payload, headers=headers, method=method)
        try:
            with urlopen(request, timeout=30) as response:
                raw = response.read()
        except HTTPError as error:
            detail = error.read().decode("utf-8", errors="replace")
            raise FigmaAPIError(
                f"Figma API returned HTTP {error.code}: {detail[:500]}"
            ) from error
        except URLError as error:
            raise FigmaAPIError(f"Could not reach the Figma API: {error.reason}") from error

        if not raw:
            return None
        try:
            return json.loads(raw.decode("utf-8"))
        except json.JSONDecodeError as error:
            raise FigmaAPIError("Figma returned a non-JSON response") from error

    def me(self) -> Any:
        return self._request("GET", "/v1/me")

    def get_file(
        self,
        file_key: str,
        *,
        depth: int | None = None,
        ids: list[str] | None = None,
        branch_data: bool = False,
    ) -> Any:
        return self._request(
            "GET",
            f"/v1/files/{extract_file_key(file_key)}",
            query={
                "depth": depth,
                "ids": ",".join(ids) if ids else None,
                "branch_data": branch_data,
            },
        )

    def get_nodes(
        self,
        file_key: str,
        node_ids: list[str],
        *,
        depth: int | None = None,
        geometry: str | None = None,
    ) -> Any:
        if not node_ids:
            raise ValueError("node_ids must contain at least one node id")
        return self._request(
            "GET",
            f"/v1/files/{extract_file_key(file_key)}/nodes",
            query={
                "ids": ",".join(node_ids),
                "depth": depth,
                "geometry": geometry,
            },
        )

    def get_metadata(self, file_key: str) -> Any:
        return self._request("GET", f"/v1/files/{extract_file_key(file_key)}/meta")

    def get_image_urls(
        self,
        file_key: str,
        node_ids: list[str],
        *,
        format: str = "png",
        scale: float | None = None,
    ) -> Any:
        if not node_ids:
            raise ValueError("node_ids must contain at least one node id")
        return self._request(
            "GET",
            f"/v1/images/{extract_file_key(file_key)}",
            query={
                "ids": ",".join(node_ids),
                "format": format,
                "scale": scale,
            },
        )

    def get_comments(self, file_key: str, *, as_markdown: bool = True) -> Any:
        return self._request(
            "GET",
            f"/v1/files/{extract_file_key(file_key)}/comments",
            query={"as_md": as_markdown},
        )

    def get_team_folders(self, team_id: str) -> Any:
        """List top-level folders visible to the authenticated user."""

        return self._request("GET", f"/v2/teams/{team_id}/folders")

    def get_folder_folders(self, folder_id: str) -> Any:
        """List direct subfolders visible inside a folder."""

        return self._request("GET", f"/v2/folders/{folder_id}/folders")

    def get_folder_files(self, folder_id: str, *, branch_data: bool = False) -> Any:
        """List files directly inside a folder."""

        return self._request(
            "GET",
            f"/v2/folders/{folder_id}/files",
            query={"branch_data": branch_data},
        )

    def list_team_files(self, team_id: str) -> list[dict[str, Any]]:
        """Traverse visible folders and return a flat list of accessible files."""

        discovered: list[dict[str, Any]] = []

        def walk(folder: Mapping[str, Any], parent_name: str = "") -> None:
            folder_id = str(folder.get("id", ""))
            folder_name = str(folder.get("name", folder_id))
            path = f"{parent_name}/{folder_name}".strip("/")
            files = self.get_folder_files(folder_id).get("files", [])
            for file in files:
                discovered.append({**file, "folder_path": path})
            children = self.get_folder_folders(folder_id).get("folders", [])
            for child in children:
                walk(child, path)

        roots = self.get_team_folders(team_id).get("folders", [])
        for root in roots:
            walk(root)
        return discovered

    def post_comment(
        self,
        file_key: str,
        message: str,
        *,
        comment_id: str | None = None,
        client_meta: Mapping[str, Any] | None = None,
    ) -> Any:
        if not message.strip():
            raise ValueError("message must not be empty")
        body: dict[str, Any] = {"message": message}
        if comment_id:
            body["comment_id"] = comment_id
        if client_meta:
            body["client_meta"] = dict(client_meta)
        return self._request(
            "POST",
            f"/v1/files/{extract_file_key(file_key)}/comments",
            body=body,
        )


def _load_local_env() -> None:
    """Load simple KEY=VALUE entries from a gitignored workspace .env file."""

    env_path = Path.cwd() / ".env"
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text().splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[7:].lstrip()
        if "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip("\"'")
        if key and value:
            os.environ.setdefault(key, value)

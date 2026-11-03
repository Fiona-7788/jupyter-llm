#!/usr/bin/env python3
"""Command-line access to the local Figma REST integration."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys

# Make the source checkout runnable before it is installed as a package.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from figma_api import FigmaAPIError, FigmaClient


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Inspect and annotate a Figma file")
    parser.add_argument(
        "--token-env",
        default="FIGMA_ACCESS_TOKEN",
        help="environment variable containing the token (default: FIGMA_ACCESS_TOKEN)",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    subparsers.add_parser("me", help="show the authenticated Figma user")

    team_files = subparsers.add_parser(
        "team-files", help="discover accessible files from a team ID"
    )
    team_files.add_argument("team_id", help="team ID from the Figma team URL")

    for name, help_text in [
        ("file", "fetch a file document"),
        ("metadata", "fetch file metadata"),
        ("comments", "fetch file comments"),
    ]:
        command = subparsers.add_parser(name, help=help_text)
        command.add_argument("file", help="Figma file URL or file key")
    subparsers.choices["file"].add_argument(
        "--depth", type=int, help="limit document traversal depth"
    )

    nodes = subparsers.add_parser("nodes", help="fetch selected nodes")
    nodes.add_argument("file", help="Figma file URL or file key")
    nodes.add_argument("node_ids", nargs="+", help="node IDs such as 12:34")
    nodes.add_argument("--depth", type=int)

    image = subparsers.add_parser("images", help="fetch rendered image URLs")
    image.add_argument("file", help="Figma file URL or file key")
    image.add_argument("node_ids", nargs="+", help="node IDs such as 12:34")
    image.add_argument("--format", choices=["png", "jpg", "svg", "pdf"], default="png")
    image.add_argument("--scale", type=float)

    comment = subparsers.add_parser("comment", help="post a comment to a file")
    comment.add_argument("file", help="Figma file URL or file key")
    comment.add_argument("message")

    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        client = FigmaClient(token_env=args.token_env)
        if args.command == "me":
            result = client.me()
        elif args.command == "team-files":
            result = client.list_team_files(args.team_id)
        elif args.command == "file":
            result = client.get_file(args.file, depth=args.depth)
        elif args.command == "metadata":
            result = client.get_metadata(args.file)
        elif args.command == "comments":
            result = client.get_comments(args.file)
        elif args.command == "nodes":
            result = client.get_nodes(args.file, args.node_ids, depth=args.depth)
        elif args.command == "images":
            result = client.get_image_urls(
                args.file, args.node_ids, format=args.format, scale=args.scale
            )
        elif args.command == "comment":
            result = client.post_comment(args.file, args.message)
        else:  # pragma: no cover - argparse enforces command choices
            raise AssertionError(args.command)
        print(json.dumps(result, indent=2, sort_keys=True))
        return 0
    except (FigmaAPIError, ValueError) as error:
        print(f"figma-api: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())

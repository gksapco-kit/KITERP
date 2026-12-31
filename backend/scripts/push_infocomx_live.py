"""Publish the InfocomX corporate template to the live website builder.

Reads the password from the IX_PASS environment variable. Does not store it.
"""
from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

API = os.environ.get("IX_API", "https://kiterp.com/api/v1")
LOGIN = os.environ.get("IX_LOGIN", "9703200341")
PASSWORD = os.environ.get("IX_PASS", "")
SLUG = os.environ.get("IX_SLUG", "infocomx-technologies")
ROOT = Path(__file__).resolve().parents[1]
TEMPLATE = ROOT / "app" / "services" / "website_templates" / "infocomx_corporate.py"


def request(method, path, token=None, body=None, timeout=180):
    data = None if body is None else json.dumps(body).encode("utf-8")
    headers = {"Accept": "application/json"}
    if body is not None:
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(API + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as response:
            raw = response.read().decode("utf-8", "replace")
            return response.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")
        raise SystemExit(f"{method} {path} -> {exc.code} {detail[:800]}") from exc


def load_template():
    spec = spec_from_file_location("infocomx_corporate", TEMPLATE)
    module = module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.build_infocomx_corporate_template()


def export_payload(template):
    pages = []
    for index, page in enumerate(template["pages"]):
        pages.append({
            "title": page["title"],
            "slug": page["slug"],
            "page_type": page.get("page_type", "custom"),
            "is_homepage": page.get("is_homepage", False),
            "show_in_nav": page.get("show_in_nav", True),
            "sort_order": index,
            "blocks": [
                {
                    "block_type": block["block_type"],
                    "label": block.get("label"),
                    "props": block.get("props", {}),
                    "style_overrides": {},
                    "visible": True,
                    "sort_order": block_index,
                }
                for block_index, block in enumerate(page.get("blocks", []))
            ],
        })
    style = dict(template.get("default_style") or {})
    style["applied_template_id"] = "infocomx_corporate"
    style["applied_template_name"] = "InfocomX Corporate"
    return {
        "export_version": 2,
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "site": {
            "name": "InfocomX",
            "description": "InfocomX corporate website",
            "style_config": style,
            "seo_title": "InfocomX",
            "seo_description": "SAP services, center of excellence, and KIT ERP from InfocomX.",
            "language": "en",
            "currency": "INR",
            "pages": pages,
        },
    }


def login():
    if not PASSWORD:
        raise SystemExit("IX_PASS is not set")
    attempts = [
        {"login": LOGIN, "password": PASSWORD, "vendor_slug": SLUG},
        {"login": LOGIN, "password": PASSWORD},
    ]
    last = None
    for body in attempts:
        try:
            status, data = request("POST", "/auth/login", body=body, timeout=40)
            if data and data.get("access_token"):
                return data["access_token"]
            last = data
        except SystemExit as exc:
            last = str(exc)
    raise SystemExit(f"Login failed: {last}")


def main():
    token = login()
    print("logged in")
    status, sites = request("GET", "/vendors/me/websites/", token=token)
    print("sites", status, len(sites or []))
    for site in sites or []:
        print(f"- {site.get('name')} published={site.get('is_published')} pages={site.get('page_count')} id={site.get('id')}")
    if "--list" in sys.argv:
        return
    payload = export_payload(load_template())
    print("importing", len(payload["site"]["pages"]), "pages")
    status, created = request("POST", "/vendors/me/websites/import", token=token, body=payload, timeout=180)
    site_id = created["id"]
    print("created", created.get("name"), site_id, "status", status)
    status, published = request("POST", f"/vendors/me/websites/{site_id}/publish", token=token, timeout=180)
    print("published", published.get("is_published"), published.get("status"), "http", status)


if __name__ == "__main__":
    main()

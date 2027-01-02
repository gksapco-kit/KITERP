"""One-off generator. Writes the InfocomX website-builder template module."""
import html
import json
import re
import urllib.request
from datetime import datetime
from pathlib import Path

OUT = Path(r"D:\Infocomex\workSpace_KITERP\KITERP\backend\app\services\website_templates\infocomx_corporate.py")

NAV = [
    {"label": "About Us", "url": "/about-us"},
    {"label": "COE", "url": "/coe"},
    {"label": "Services", "url": "/services"},
    {"label": "Solutions", "url": "/solutions"},
    {"label": "Blogs", "url": "/blogs"},
    {"label": "Careers", "url": "/career"},
    {"label": "Contact Us", "url": "/contact-us"},
]

SAP = [
    ("SAP ERP", "/saperp"),
    ("SAP S/4HANA", "/sap-s-4hana"),
    ("RISE with SAP", "/rise-with-sap"),
    ("Grow with SAP", "/growth-with-sap"),
    ("SAP Business by Design", "/sap-business-bydesign"),
    ("SAP Business One", "/sap-business-one"),
    ("SAP Success Factor", "/sap-success-factor"),
    ("SAP Business All-in-One", "/sap-business-all-in-one"),
]
LOBS = [
    ("Asset Management", "/asset-management"),
    ("Environment, Health, and Safety (EHS)", "/environment-health-safety-ehs"),
    ("Finance", "/finance"),
    ("Human Resources", "/human-resources"),
    ("Manufacturing", "/manufacturing"),
    ("Sourcing and Procurement", "/sourcing-and-procurement"),
    ("Sales", "/sales"),
    ("Service", "/lobs-service"),
    ("Supply Chain", "/supply-chain"),
    ("R&D/Engineering", "/rd-engineering"),
]
OTHER = [
    ("BTP", "/btp"),
    ("Testing", "/testing"),
    ("AMS", "/ams"),
    ("Cloud Transformation", "/cloud-transformation"),
    ("SAP Analytics", "/sap-analytics"),
]
SOLUTIONS = [
    ("Supply Chain Management", "/supply-chain-management"),
    ("Human Capital Management", "/human-capital-management"),
    ("BTP", "/btp-2"),
    ("Basis and Security", "/basis-and-security"),
    ("Customer Experience and CRM", "/customer-experience-and-crm"),
    ("Data Management and Analytics", "/data-managementand-analytics"),
    ("SAP Business Process and Enterprise Service Management", "/sap-business-processand-enterprise-service-management"),
    ("Enterprise Content Management", "/enterprise-content-management"),
    ("Agriculture and Agribusiness", "/agriculture-agribusiness"),
    ("Manufacturing Execution Systems", "/manufacturing-execution-systems"),
    ("Spend Management", "/spend-management"),
]
KIT = [
    ("KIT ERP", "https://kiterp.com"),
    ("Website Builder", "https://kiterp.com"),
    ("Sales & Commerce", "https://kiterp.com"),
    ("Inventory", "https://kiterp.com"),
    ("Finance", "https://kiterp.com"),
    ("CRM", "https://kiterp.com"),
    ("HR", "https://kiterp.com"),
]

SKIP = {"thank-you", "request-demo", "home", "contact-us", "career", "blogs"}
TOP = {"home", "about-us", "coe", "services", "solutions", "blogs", "career", "contact-us"}


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=60) as response:
        return json.loads(response.read().decode("utf-8", "replace"))


def fetch_all(kind):
    rows = []
    page = 1
    while True:
        data = get(f"https://infocomx.com/wp-json/wp/v2/{kind}?per_page=50&page={page}&_fields=slug,title,content,date")
        if not data:
            break
        rows.extend(data)
        if len(data) < 50:
            break
        page += 1
    return rows


def blocks_from_html(raw):
    text = re.sub(r"<script[\s\S]*?</script>", " ", raw or "", flags=re.I)
    text = re.sub(r"<style[\s\S]*?</style>", " ", text, flags=re.I)
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"</p>", "\n\n", text, flags=re.I)
    text = re.sub(r"</h[1-6]>", "\n\n", text, flags=re.I)
    text = re.sub(r"</li>", "\n", text, flags=re.I)
    text = re.sub(r"<li[^>]*>", "- ", text, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text).replace("\u00a0", " ")
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = re.sub(r"[ \t]{2,}", " ", text)
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    items = []
    for para in paras:
        lines = [ln.strip() for ln in para.splitlines() if ln.strip()]
        if lines and all(ln.startswith("-") for ln in lines):
            items.extend(("li", ln.lstrip("- ").strip()) for ln in lines)
        else:
            joined = re.sub(r"\s+", " ", " ".join(lines)).strip()
            if joined.lower() in {"read more", "learn more"} or len(joined) < 2:
                continue
            items.append(("p", joined))
    if len(items) >= 4 and len(items) % 2 == 0 and items[: len(items) // 2] == items[len(items) // 2 :]:
        items = items[: len(items) // 2]
    kept = []
    for item in items:
        if kept and kept[-1] == item:
            continue
        kept.append(item)
    return kept


def to_html(items):
    parts = []
    bullets = []

    def flush():
        if bullets:
            parts.append("<ul>" + "".join(f"<li>{html.escape(b)}</li>" for b in bullets) + "</ul>")
            bullets.clear()

    for kind, text in items:
        if kind == "li":
            bullets.append(text)
        else:
            flush()
            parts.append(f"<p>{html.escape(text)}</p>")
    flush()
    return "".join(parts) or "<p></p>"


def link_list(pairs):
    return "<ul>" + "".join(
        f'<li><a href="{html.escape(url)}">{html.escape(label)}</a></li>' for label, url in pairs
    ) + "</ul>"


def nav():
    return {"block_type": "nav", "props": {
        "brand": "InfocomX",
        "show_cart": False,
        "show_search": False,
        "show_login": False,
        "nav_links_source": "manual",
        "nav_links": NAV,
        "cta_label": "Request Free Demo",
        "cta_url": "/contact-us",
    }}


def footer():
    return {"block_type": "footer", "props": {
        "copyright": f"Copyright © 2026 to {datetime.now().year} - Infocomx All Rights Reserved.",
        "show_social": True,
        "show_legal": True,
        "footer_columns": [
            {"title": "Quick Links", "links": [
                {"label": "About Us", "href": "/about-us"},
                {"label": "COE", "href": "/coe"},
                {"label": "Blogs", "href": "/blogs"},
                {"label": "Contact Us", "href": "/contact-us"},
                {"label": "Privacy Policy", "href": "/privacy-policy"},
                {"label": "Terms & Conditions", "href": "/terms"},
            ]},
            {"title": "Contact Info", "links": [
                {"label": "+91 94417 57900", "href": "tel:+919441757900"},
                {"label": "+1 262 7099907", "href": "tel:+12627099907"},
                {"label": "email@infocomx.com", "href": "mailto:email@infocomx.com"},
            ]},
        ],
    }}


def announce():
    return {"block_type": "announcement_bar", "props": {
        "text": "Telangana, India  ·  Delaware, US  ·  email@infocomx.com  ·  +91 94417 57900",
        "color": "#082047",
        "show_close": False,
    }}


def hero(title, subtitle, url):
    return {"block_type": "hero", "props": {
        "headline": title,
        "subtitle": subtitle,
        "bg_style": "gradient",
        "layout": "centered",
        "cta_primary": "Request Free Demo",
        "cta_primary_url": url,
    }}


def page(title, slug, page_type, blocks, homepage=False):
    return {
        "title": title,
        "slug": slug,
        "page_type": page_type,
        "is_homepage": homepage,
        "show_in_nav": slug in TOP,
        "blocks": [announce(), nav(), *blocks, footer()],
    }


def rich(title, body_html):
    return {"block_type": "rich_text", "props": {
        "content": f"<h2>{html.escape(title)}</h2>{body_html}",
        "layout": "wide",
    }}


pages = []
pages.append(page("Home", "home", "home", [
    hero(
        "SAP ERP",
        "Unlock the full potential of SAP Business Technology Platform with InfocomX's expertise and innovative solutions.",
        "/saperp",
    ),
    {"block_type": "features", "props": {
        "title": "Services",
        "layout": "grid-3",
        "features": [{"title": label, "desc": "Elevate your business with SAP solutions by InfocomX.", "icon": "Layers"} for label, _url in SAP],
    }},
    rich("Our SAP, KIT ERP, and line-of-business services", "".join([
        "<h3>SAP</h3>", link_list(SAP),
        "<h3>KIT ERP</h3>", link_list(KIT),
        "<h3>LOB's</h3>", link_list(LOBS),
        "<h3>Other SAP Services</h3>", link_list(OTHER),
    ])),
    {"block_type": "features", "props": {
        "title": "You've Got Business, We Have Got Brilliant Minds",
        "layout": "grid-2",
        "features": [
            {"title": "Initiative", "desc": "Initiative-taking approach to deliver cutting-edge solutions that are not only innovative but also highly effective.", "icon": "Zap"},
            {"title": "Expectations", "desc": "Make sure our services are always beyond expectations, no matter what.", "icon": "Star"},
            {"title": "Learning", "desc": "Keep learning and improving to stay up to date with the latest trends and technologies.", "icon": "BookOpen"},
            {"title": "Planning", "desc": "Think about what could go wrong and have a mitigation ready for it.", "icon": "Shield"},
        ],
    }},
    {"block_type": "stats", "props": {
        "title": "InfocomX",
        "stats": [
            {"value": "21k", "label": "Hours of SAP Experience"},
            {"value": "100%", "label": "Customer Satisfaction"},
            {"value": "100%", "label": "Transparent Pricing & Value Proposition"},
            {"value": "99.5+", "label": "SLAs and KPIs met"},
        ],
    }},
    {"block_type": "cta", "props": {
        "headline": "Request a free demo",
        "subtitle": "Talk to InfocomX about SAP, KIT ERP, or a center of excellence.",
        "cta_label": "Contact Us",
        "cta_url": "/contact-us",
    }},
], True))

wp_pages = {row["slug"]: row for row in fetch_all("pages")}
wp_posts = fetch_all("posts")

for slug, row in wp_pages.items():
    if slug in SKIP:
        continue
    title = html.unescape(re.sub("<[^>]+>", "", row["title"]["rendered"]))
    body = to_html(blocks_from_html(row["content"]["rendered"]))
    pages.append(page(title, slug, "custom", [
        hero(title, "InfocomX", f"/{slug}"),
        rich(title, body),
    ]))

pages.append(page("Services", "services", "services", [
    hero("Services", "SAP, KIT ERP, line-of-business, and other SAP services.", "/contact-us"),
    rich("Services", "".join([
        "<h3>SAP</h3>", link_list(SAP),
        "<h3>KIT ERP</h3>", link_list(KIT),
        "<h3>LOB's</h3>", link_list(LOBS),
        "<h3>Other SAP Services</h3>", link_list(OTHER),
    ])),
]))
pages.append(page("Solutions", "solutions", "custom", [
    hero("Solutions", "Industry and platform solutions from InfocomX.", "/contact-us"),
    rich("Solutions", link_list(SOLUTIONS)),
]))

blog_items = []
for post in wp_posts:
    slug = post["slug"]
    title = html.unescape(re.sub("<[^>]+>", "", post["title"]["rendered"]))
    body = to_html(blocks_from_html(post["content"]["rendered"]))
    blog_items.append((title, f"/{slug}"))
    pages.append(page(title, slug, "blog", [
        hero(title, "InfocomX Blog", "/blogs"),
        rich(title, body),
    ]))

pages.append(page("Blogs", "blogs", "blog", [
    hero("Blogs", "Notes on SAP BTP, S/4HANA, and delivery.", "/contact-us"),
    rich("Latest blogs", link_list(blog_items)),
]))

INDIA = "No. 36, East Door, 3rd Floor, Nasuja Building, Opp. Westin Hotel, Mindspace, Madhapur, HITEC City, Hyderabad, Telangana – 500081"
USA = "# 16192 Coastal - Highway, County of Sussex, Lewes, Delaware, 19958, United States"
pages.append(page("Contact Us", "contact-us", "contact", [
    hero("Contact Us / Request Free Demo", "Hyderabad and Delaware.", "/contact-us"),
    {"block_type": "contact_form", "props": {
        "title": "Write to Us",
        "phone": "+91 94417 57900",
        "email": "email@infocomx.com",
        "address": f"India: {INDIA}\nUSA: {USA}",
        "show_map": True,
        "layout": "split",
        "form_fields": [
            {"name": "name", "label": "Full Name", "type": "text", "required": True, "placeholder": "Full Name"},
            {"name": "email", "label": "Email", "type": "email", "required": True, "placeholder": "Email"},
            {"name": "phone", "label": "Phone", "type": "tel", "required": True, "placeholder": "Phone"},
            {"name": "message", "label": "Message", "type": "textarea", "required": True, "placeholder": "Message"},
        ],
    }},
    {"block_type": "map_embed", "props": {"title": "India", "address": INDIA}},
    {"block_type": "map_embed", "props": {"title": "USA", "address": "16192 Coastal Highway, Lewes, Delaware 19958"}},
]))
pages.append(page("Career", "career", "custom", [
    hero("Career", "Upload your CV.", "/career"),
    {"block_type": "contact_form", "props": {
        "title": "Upload Your CV",
        "email": "email@infocomx.com",
        "layout": "stacked",
        "form_fields": [
            {"name": "name", "label": "Name", "type": "text", "required": True, "placeholder": "Name"},
            {"name": "email", "label": "Email", "type": "email", "required": True, "placeholder": "Email"},
            {"name": "phone", "label": "Phone Number", "type": "tel", "required": True, "placeholder": "Phone Number"},
            {"name": "skills", "label": "Skills", "type": "text", "required": True, "placeholder": "Skills"},
            {"name": "years", "label": "Years of experience", "type": "text", "required": True, "placeholder": "Years of experience"},
            {"name": "experience", "label": "Relevant Experience", "type": "text", "required": True, "placeholder": "Relevant Experience"},
            {"name": "location", "label": "Location Preferred", "type": "text", "required": True, "placeholder": "Location Preferred"},
            {"name": "ctc", "label": "CTC", "type": "text", "required": True, "placeholder": "CTC"},
            {"name": "expected", "label": "Expected CTCT", "type": "text", "required": True, "placeholder": "Expected CTCT"},
            {"name": "employment_type", "label": "Preferred Employment Type", "type": "text", "required": True, "placeholder": "Preferred Employment Type"},
            {"name": "cv", "label": "Upload CV", "type": "file", "required": True},
        ],
    }},
]))
pages.append(page("Privacy Policy", "privacy-policy", "custom", [
    hero("Privacy Policy", "How InfocomX uses enquiry and career details.", "/contact-us"),
    rich("Privacy Policy", "<p>InfocomX uses the name, email, phone, message, and CV you submit to reply to enquiries and review applications. We do not sell personal information. Write to email@infocomx.com to update or delete your details.</p>"),
]))
pages.append(page("Terms & Conditions", "terms", "custom", [
    hero("Terms & Conditions", "How this website describes InfocomX services.", "/contact-us"),
    rich("Terms & Conditions", "<p>Service descriptions on this site are general information. A project starts when InfocomX and the client agree scope, timeline, and commercials in writing. KIT ERP links open kiterp.com.</p>"),
]))

template = {
    "id": "infocomx_corporate",
    "name": "InfocomX Corporate",
    "description": "InfocomX services site: About, COE, SAP and line-of-business pages, solutions, blogs, careers, and contact. Navy and orange.",
    "thumbnail": "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800",
    "category": "services",
    "tier": "full",
    "tags": ["SAP", "Corporate", "Services", "InfocomX"],
    "preview_palette": ["#0B2F6B", "#F97316", "#071A3D", "#FFFFFF", "#0C2148"],
    "default_style": {
        "primary_color": "#0B2F6B",
        "secondary_color": "#071A3D",
        "accent_color": "#F97316",
        "bg_color": "#F8FAFC",
        "surface_color": "#FFFFFF",
        "text_color": "#0F172A",
        "font_heading": "Inter",
        "font_body": "Inter",
        "border_radius": "rounded",
        "spacing": "comfortable",
        "animation": "subtle",
        "button_style": "filled",
    },
    "pages": pages,
}

payload = json.dumps(template, ensure_ascii=False)
module = '''"""InfocomX corporate website-builder template.

Same shape as the other entries in WEBSITE_TEMPLATES. Applying it replaces the
pages on the current website-builder site with the InfocomX menus and screens.
"""
from __future__ import annotations

import json
from typing import Any, Dict

TEMPLATE_ID = "infocomx_corporate"

_TEMPLATE = json.loads(r"""''' + payload.replace('"""', '\\"\\"\\"') + '''""")


def build_infocomx_corporate_template() -> Dict[str, Any]:
    return _TEMPLATE
'''
# raw triple quotes cannot wrap JSON that contains """. Use a normal string load.
module = (
    '"""InfocomX corporate website-builder template.\n\n'
    'Applying this template fills the current website-builder site with the InfocomX menus and screens.\n"""\n'
    "from __future__ import annotations\n\n"
    "import json\n"
    "from typing import Any, Dict\n\n"
    'TEMPLATE_ID = "infocomx_corporate"\n\n'
    "_TEMPLATE = json.loads(\n"
    + json.dumps(payload)
    + "\n)\n\n\n"
    "def build_infocomx_corporate_template() -> Dict[str, Any]:\n"
    "    return _TEMPLATE\n"
)
OUT.write_text(module, encoding="utf-8")
print("pages", len(pages), "bytes", OUT.stat().st_size)

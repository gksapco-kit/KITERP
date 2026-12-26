import logging
import mimetypes
import traceback
from pathlib import Path
from fastapi import FastAPI, Request

mimetypes.add_type("model/gltf-binary", ".glb")
mimetypes.add_type("model/gltf+json", ".gltf")
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from contextlib import asynccontextmanager

from app.config import settings
from app.database import (
    connect_redis,
    close_redis,
    startup_schema_lock,
    ensure_fiscal_year_schema,
    ensure_vendor_order_acceptance_columns,
    ensure_vendor_external_domain_columns,
    ensure_vendor_show_in_community_column,
    ensure_vendor_integration_otp_column,
    ensure_vendor_saas_billing_schema,
    ensure_product_uom_column,
    ensure_shared_stock_columns,
    ensure_yield_schema,
    ensure_service_booking_label_column,
    ensure_service_storefront_label_columns,
    ensure_variant_pricing_columns,
    ensure_goods_movement_codes,
    ensure_merchandising_tables,
    ensure_loyalty_tables,
    ensure_crm_tables,
    ensure_pos_transaction_accounting_columns,
    ensure_journal_entry_attachments_column,
    ensure_fin_asset_date_columns,
    ensure_website_tables,
    ensure_pm_tables,
    ensure_restaurant_schema,
    ensure_rental_schema,
    ensure_modifier_schema,
    ensure_reservation_schema,
    ensure_restaurant_outlet_schema,
    ensure_restaurant_order_adjustments,
    ensure_purchase_requisition_schema,
    ensure_user_contact_not_globally_unique,
    ensure_user_platform_staff_role_column,
    ensure_customer_verification_columns,
    ensure_signup_otp_cache_table,
    ensure_customer_store_id_column,
    ensure_customer_sales_area_column,
    ensure_txn_store_id_columns,
    ensure_store_hierarchy_columns,
    ensure_sales_area_tables,
    ensure_controlling_area_tables,
    ensure_production_materials_columns,
    ensure_production_routing_tables,
    ensure_production_hardening_columns,
    ensure_user_contact_change_request_table,
    ensure_storefront_contact_query_table,
    ensure_platform_job_role_table,
    ensure_platform_career_application_table,
    ensure_storage_location_plant_nullable,
    ensure_product_soft_delete,
    ensure_invoice_soft_delete,
    ensure_invoice_additional_charges,
    ensure_pharma_schema,
    ensure_realestate_schema,
    ensure_asset_mgmt_schema,
)
from app.middleware.tenant import TenantMiddleware
from app.middleware.audit import CrmAuditMiddleware
from app.middleware.vendor_platform_staff_audit import VendorPlatformStaffMutationAuditMiddleware
from app.middleware.vendor_dashboard_context import VendorDashboardContextMiddleware
from app.api.v1.router import api_router

logger = logging.getLogger("uvicorn.error")

CORS_ORIGINS = [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:3002",
    "http://localhost:5173",
    "http://localhost:8081",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001",
    "http://127.0.0.1:3002",
    "http://127.0.0.1:5173",
]


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Production uses uvicorn --workers 4; each worker runs lifespan. Concurrent
    # ALTER TABLE ... AccessExclusiveLock deadlocks (seen on crm_activity).
    async with startup_schema_lock():
        await ensure_fiscal_year_schema()
        await ensure_vendor_order_acceptance_columns()
        await ensure_vendor_external_domain_columns()
        await ensure_vendor_show_in_community_column()
        await ensure_vendor_integration_otp_column()
        await ensure_vendor_saas_billing_schema()
        await ensure_product_uom_column()
        await ensure_shared_stock_columns()
        await ensure_yield_schema()
        await ensure_service_booking_label_column()
        await ensure_service_storefront_label_columns()
        await ensure_variant_pricing_columns()
        await ensure_goods_movement_codes()
        await ensure_merchandising_tables()
        await ensure_loyalty_tables()
        await ensure_crm_tables()
        await ensure_pos_transaction_accounting_columns()
        await ensure_journal_entry_attachments_column()
        await ensure_fin_asset_date_columns()
        await ensure_website_tables()
        await ensure_pm_tables()
        await ensure_restaurant_schema()
        await ensure_rental_schema()
        await ensure_modifier_schema()
        await ensure_reservation_schema()
        await ensure_restaurant_outlet_schema()
        await ensure_restaurant_order_adjustments()
        await ensure_purchase_requisition_schema()
        await ensure_user_contact_not_globally_unique()
        await ensure_user_platform_staff_role_column()
        await ensure_signup_otp_cache_table()
        await ensure_customer_verification_columns()
        await ensure_customer_store_id_column()
        await ensure_txn_store_id_columns()
        await ensure_store_hierarchy_columns()
        await ensure_sales_area_tables()
        await ensure_customer_sales_area_column()
        await ensure_controlling_area_tables()
        await ensure_production_materials_columns()
        await ensure_production_routing_tables()
        await ensure_production_hardening_columns()
        await ensure_user_contact_change_request_table()
        await ensure_storefront_contact_query_table()
        await ensure_platform_job_role_table()
        await ensure_platform_career_application_table()
        await ensure_storage_location_plant_nullable()
        await ensure_product_soft_delete()
        await ensure_invoice_soft_delete()
        await ensure_invoice_additional_charges()
        await ensure_pharma_schema()
        await ensure_realestate_schema()
        await ensure_asset_mgmt_schema()
    await connect_redis()
    from app.services.email_service import email_is_configured, resolve_from_email, sendgrid_api_key, sendgrid_api_keys

    keys = sendgrid_api_keys()
    sg = (settings.SENDGRID_API_KEY or "").strip()
    smtp_pwd = (settings.SMTP_PASSWORD or "").strip()
    if sg.startswith("SG.") and smtp_pwd.startswith("SG.") and sg != smtp_pwd:
        logger.warning(
            "SENDGRID_API_KEY differs from SMTP_PASSWORD — only SENDGRID_API_KEY is used for "
            "email OTP. Sync SMTP_PASSWORD to the same SG. key or clear it. FROM_EMAIL=%s",
            resolve_from_email(),
        )
    if email_is_configured():
        via = "SendGrid API" if sendgrid_api_key() else "SMTP"
        logger.info(
            "Email delivery configured (%s, from=%s, keys=%s). Order emails and OTP will send.",
            via,
            resolve_from_email(),
            len(keys),
        )
    else:
        logger.warning(
            "Email delivery NOT configured — set SENDGRID_API_KEY (and verified FROM_EMAIL) "
            "in .env.config (prod) or backend/.env (dev), then recreate the backend container. "
            "Until then, emails are logged only and OTP codes appear as dev_hint in the UI."
        )
    yield
    await close_redis()


app = FastAPI(
    title=settings.APP_NAME,
    description="KIT ERP API - Business Management Platform",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS first so all responses (including errors) get CORS headers
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?$|https?://.*\.kiterp\.com|https?://\d{1,3}(\.\d{1,3}){3}(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(TenantMiddleware)
app.add_middleware(VendorDashboardContextMiddleware)
app.add_middleware(CrmAuditMiddleware)
app.add_middleware(VendorPlatformStaffMutationAuditMiddleware)

# API Routes
app.include_router(api_router, prefix=settings.API_V1_PREFIX)

# Serve uploaded files. Prefer the local volume; if the object is only on S3
# (or local serve would 500), redirect to the public bucket/CloudFront URL.
uploads_dir = Path(__file__).resolve().parent.parent / "uploads"
try:
    uploads_dir.mkdir(parents=True, exist_ok=True)
except OSError as exc:
    logger.warning("Upload directory not writable at startup (%s): %s", uploads_dir, exc)


@app.api_route("/uploads/{file_path:path}", methods=["GET", "HEAD"], include_in_schema=False)
async def serve_uploaded_file(file_path: str):
    """Stream website/product media without buffering the whole file into RAM."""
    from app.services.file_service import FileService

    # Images that ship with built-in website templates live in the repo (not in the
    # per-environment uploads volume), so they render the same on every deployment.
    if file_path.startswith("template-assets/"):
        assets_root = (Path(__file__).resolve().parent / "template_assets").resolve()
        candidate = (assets_root / file_path[len("template-assets/"):]).resolve()
        if assets_root in candidate.parents and candidate.is_file():
            return FileResponse(candidate, headers={"Cache-Control": "public, max-age=86400"})
        return JSONResponse(status_code=404, content={"detail": "File not found"})

    fs = FileService()
    local = fs.safe_local_path(file_path)
    if local is not None and local.is_file():
        return FileResponse(local)
    remote = fs.remote_public_url(file_path)
    if remote:
        return RedirectResponse(url=remote, status_code=302)
    return JSONResponse(status_code=404, content={"detail": "File not found"})


from fastapi.exceptions import RequestValidationError
from fastapi.exception_handlers import http_exception_handler
from fastapi import status
from sqlalchemy.exc import MultipleResultsFound, SQLAlchemyError
from starlette.exceptions import HTTPException as StarletteHTTPException


def _cors_headers(origin: str) -> dict:
    if not origin:
        origin = "*"
    return {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Methods": "*",
        "Access-Control-Allow-Headers": "*",
    }


def _public_db_error_detail(exc: SQLAlchemyError) -> str:
    """Never send driver/SQL dumps (asyncpg class names, missing columns) to the UI."""
    orig = getattr(exc, "orig", None)
    raw = f"{orig if orig is not None else exc}".lower()
    if (
        "does not exist" in raw
        or "undefinedcolumn" in raw
        or "undefinedtable" in raw
        or "undefinedobject" in raw
    ):
        return (
            "This action cannot be completed right now. "
            "Please try again, or contact support if it continues."
        )
    if "unique" in raw or "duplicate" in raw or "already exists" in raw:
        return "A record with this information already exists."
    if "foreign key" in raw or "foreignkeyviolation" in raw:
        return "The linked record is missing or no longer available."
    if "not-null" in raw or "notnullviolation" in raw or "null value" in raw:
        return "A required value was missing. Please check the form and try again."
    return "A database error occurred. Please try again, or contact support if it continues."


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    logger.error("Validation error on %s %s: %s", request.method, request.url.path, exc.errors())
    origin = request.headers.get("origin", "") or "*"
    errors = []
    for error in exc.errors():
        field_path = " -> ".join(str(loc) for loc in error["loc"])
        errors.append({"field": field_path, "message": error["msg"], "type": error["type"]})
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": errors, "message": "Validation error. Please check your input."},
        headers=_cors_headers(origin),
    )


@app.exception_handler(MultipleResultsFound)
async def multiple_results_found_handler(request: Request, exc: MultipleResultsFound):
    """ORM expected at most one row (e.g. duplicate vendor_user for same user+vendor). Not a DB outage."""
    logger.warning(
        "MultipleResultsFound on %s %s: %s",
        request.method,
        request.url.path,
        exc,
    )
    origin = request.headers.get("origin", "") or "*"
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={
            "detail": {
                "code": "ambiguous_vendor_resolution",
                "message": (
                    "More than one matching record was found for this account on this business "
                    "(often duplicate customer or team membership rows). "
                    "Try signing in with an existing account, or ask support to clean up duplicate "
                    "customer / vendor_user rows for this vendor."
                ),
                "technical": str(exc),
            },
            "message": "Ambiguous store context — duplicate database rows for this account on this vendor.",
        },
        headers=_cors_headers(origin),
    )


@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(request: Request, exc: SQLAlchemyError):
    """DB/schema errors must not be swallowed as generic 500 — subclass SQLAlchemyError before Exception."""
    if isinstance(exc, MultipleResultsFound):
        return await multiple_results_found_handler(request, exc)
    logger.error(
        "Database error on %s %s: %s\n%s",
        request.method,
        request.url.path,
        exc,
        traceback.format_exc(),
    )
    origin = request.headers.get("origin", "") or "*"
    detail = _public_db_error_detail(exc)
    raw_db = f"{getattr(exc, 'orig', None) or exc}".lower()
    is_conflict = any(
        k in raw_db
        for k in ("unique", "duplicate", "foreign key", "foreignkeyviolation")
    ) and not any(k in raw_db for k in ("undefinedcolumn", "undefinedtable"))
    return JSONResponse(
        status_code=409 if is_conflict else 503,
        content={
            "detail": detail,
            "type": type(exc).__name__,
            "message": detail,
        },
        headers=_cors_headers(origin),
    )


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    # Safety net: HTTPException must never become a misleading HTTP 500 JSON body.
    if isinstance(exc, StarletteHTTPException):
        return await http_exception_handler(request, exc)
    logger.error("Unhandled exception on %s %s: %s\n%s", request.method, request.url.path, exc, traceback.format_exc())
    origin = request.headers.get("origin", "") or "*"
    raw = str(exc)
    low = raw.lower()
    looks_like_dump = (
        "<class '" in raw
        or "Traceback" in raw
        or "asyncpg" in low
        or "sqlalchemy" in low
        or "psycopg" in low
        or ("does not exist" in low and any(k in low for k in ("relation", "column", "table")))
    )
    # KeyError / bare tokens like "'field_name'" are meaningless to users.
    too_cryptic = (
        isinstance(exc, (KeyError, AttributeError, TypeError, IndexError))
        or len(raw.strip()) < 4
    )
    detail = (
        "Something went wrong. Please try again, or contact support if it continues."
        if looks_like_dump or too_cryptic
        else raw.strip()[:240]
    )
    return JSONResponse(
        status_code=500,
        content={"detail": detail, "type": type(exc).__name__, "message": detail},
        headers=_cors_headers(origin),
    )


@app.get("/health")
async def health_check():
    from app.services.email_service import (
        email_is_configured,
        last_email_send_error,
        resolve_from_email,
        sendgrid_api_key,
        sendgrid_api_keys,
    )

    configured = email_is_configured()
    key = sendgrid_api_key()
    sg = (settings.SENDGRID_API_KEY or "").strip()
    smtp_pwd = (settings.SMTP_PASSWORD or "").strip()
    return {
        "status": "healthy",
        "email_otp_configured": configured,
        "email_provider": (
            "sendgrid" if key else "smtp" if configured else "none"
        ),
        "email_from": resolve_from_email() if configured else None,
        "sendgrid_keys_configured": len(sendgrid_api_keys()),
        "sendgrid_key_suffix": key[-4:] if key else None,
        "sendgrid_smtp_password_mismatch": bool(
            sg.startswith("SG.") and smtp_pwd.startswith("SG.") and sg != smtp_pwd
        ),
        "last_email_send_error": last_email_send_error(),
    }


@app.get("/")
async def root():
    return {
        "name": settings.APP_NAME,
        "version": "1.0.0",
        "docs": "/docs",
    }

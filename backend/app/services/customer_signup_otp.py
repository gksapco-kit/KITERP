"""Pre-registration OTP for storefront customer signup (per vendor + business unit)."""
from __future__ import annotations

import json
import logging
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)

_memory_otp: dict[str, dict] = {}

_OTP_PREFIX = "kiterp:customer_signup:"
_OTP_TTL_SEC = 600


def _scope(vendor_id: UUID, store_id: Optional[UUID]) -> str:
    return f"v:{vendor_id}:s:{store_id or 'all'}"


def _redis_key(vendor_id: UUID, store_id: Optional[UUID], channel: str, contact_key: str) -> str:
    return f"{_OTP_PREFIX}{_scope(vendor_id, store_id)}:{channel}:{contact_key}"


def phone_key(phone: str) -> str:
    return re.sub(r"\D", "", phone or "")


def email_key(email: str) -> str:
    return (email or "").strip().lower()


def parse_otp_expiry(value: object) -> datetime | None:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    if not isinstance(value, str) or not value.strip():
        return None
    text = value.strip().replace("Z", "+00:00")
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        parsed = datetime.strptime(text[:19], "%Y-%m-%dT%H:%M:%S")
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def _serialize(entry: dict) -> str:
    payload = dict(entry)
    exp = payload.get("expires_at")
    if isinstance(exp, datetime):
        payload["expires_at"] = exp.isoformat()
    return json.dumps(payload)


def _deserialize(raw: object) -> dict:
    if isinstance(raw, bytes):
        raw = raw.decode()
    data = json.loads(raw)
    data["expires_at"] = parse_otp_expiry(data.get("expires_at"))
    return data


async def _db_save_otp(key: str, raw_json: str, expires_at: datetime | None) -> None:
    from sqlalchemy import text

    from app.database import AsyncSessionLocal

    if expires_at is None:
        expires_at = datetime.now(timezone.utc) + timedelta(seconds=_OTP_TTL_SEC)
    async with AsyncSessionLocal() as session:
        await session.execute(
            text("""
                INSERT INTO signup_otp_cache (cache_key, payload, expires_at)
                VALUES (:key, :payload, :expires_at)
                ON CONFLICT (cache_key) DO UPDATE
                SET payload = EXCLUDED.payload, expires_at = EXCLUDED.expires_at
            """),
            {"key": key, "payload": raw_json, "expires_at": expires_at},
        )
        await session.commit()


async def _db_load_otp(key: str) -> dict | None:
    from sqlalchemy import text

    from app.database import AsyncSessionLocal

    async with AsyncSessionLocal() as session:
        row = await session.execute(
            text("""
                SELECT payload FROM signup_otp_cache
                WHERE cache_key = :key AND expires_at > NOW()
            """),
            {"key": key},
        )
        payload = row.scalar_one_or_none()
    if not payload:
        return None
    return _deserialize(payload)


async def _db_delete_otp(key: str) -> None:
    from sqlalchemy import text

    from app.database import AsyncSessionLocal

    async with AsyncSessionLocal() as session:
        await session.execute(
            text("DELETE FROM signup_otp_cache WHERE cache_key = :key"),
            {"key": key},
        )
        await session.commit()


def _otp_scopes(store_id: Optional[UUID]) -> list[Optional[UUID]]:
    """Store-specific key first, then the vendor-wide key.

    Send and verify can disagree on the business-unit header. Keeping a
    vendor-wide copy means a valid code is still found.
    """
    if store_id is None:
        return [None]
    return [store_id, None]


async def _otp_write(key: str, entry: dict) -> None:
    from app.database import redis_client

    raw_json = _serialize(entry)
    if redis_client:
        try:
            await redis_client.setex(key, _OTP_TTL_SEC, raw_json)
        except Exception as e:
            logger.warning("Redis customer-signup OTP set failed: %s", e)
    try:
        await _db_save_otp(key, raw_json, parse_otp_expiry(entry.get("expires_at")))
    except Exception as e:
        logger.warning("DB customer-signup OTP set failed: %s", e)
    _memory_otp[key] = entry


async def _otp_read(key: str) -> dict | None:
    from app.database import redis_client

    if redis_client:
        try:
            raw = await redis_client.get(key)
            if raw:
                return _deserialize(raw)
        except Exception as e:
            logger.warning("Redis customer-signup OTP get failed: %s", e)
    try:
        stored = await _db_load_otp(key)
        if stored:
            return stored
    except Exception as e:
        logger.warning("DB customer-signup OTP get failed: %s", e)
    return _memory_otp.get(key)


async def _otp_delete(key: str) -> None:
    from app.database import redis_client

    if redis_client:
        try:
            await redis_client.delete(key)
        except Exception as e:
            logger.warning("Redis customer-signup OTP delete failed: %s", e)
    try:
        await _db_delete_otp(key)
    except Exception as e:
        logger.warning("DB customer-signup OTP delete failed: %s", e)
    _memory_otp.pop(key, None)


async def otp_set(
    vendor_id: UUID,
    store_id: Optional[UUID],
    channel: str,
    contact_key: str,
    entry: dict,
) -> None:
    for scope in _otp_scopes(store_id):
        await _otp_write(_redis_key(vendor_id, scope, channel, contact_key), entry)


async def otp_get(
    vendor_id: UUID,
    store_id: Optional[UUID],
    channel: str,
    contact_key: str,
) -> dict | None:
    entries = await otp_entries(vendor_id, store_id, channel, contact_key)
    return entries[0][1] if entries else None


async def otp_entries(
    vendor_id: UUID,
    store_id: Optional[UUID],
    channel: str,
    contact_key: str,
    extra_store_ids: Optional[list[UUID]] = None,
) -> list[tuple[Optional[UUID], dict]]:
    """Every saved code for this contact, across centres and the vendor-wide key.

    A newer code can live on one centre while verify runs with another centre
    selected. Callers must look at all of them, not the first hit.
    """
    scopes: list[Optional[UUID]] = []
    for scope in _otp_scopes(store_id):
        if scope not in scopes:
            scopes.append(scope)
    for scope in extra_store_ids or []:
        if scope not in scopes:
            scopes.append(scope)
    if None not in scopes:
        scopes.append(None)

    found: list[tuple[Optional[UUID], dict]] = []
    for scope in scopes:
        entry = await _otp_read(_redis_key(vendor_id, scope, channel, contact_key))
        if entry:
            found.append((scope, entry))
    return found


async def _vendor_store_ids(db: AsyncSession, vendor_id: UUID) -> list[UUID]:
    from sqlalchemy import select

    from app.models.store import Store

    rows = await db.execute(select(Store.id).where(Store.vendor_id == vendor_id, Store.is_active == True))
    return list(rows.scalars().all())


def phone_lookup_keys(phone: str) -> list[str]:
    """Digit keys that must match between send and verify.

    The same mobile can arrive as 9876543210, +91…, or 91…, and a multi-centre
    storefront may switch the business unit between those two requests.
    """
    from app.services.sms_service import normalize_e164

    normalized = normalize_e164(phone or "")
    full = phone_key(normalized or phone)
    keys: list[str] = []

    def add(key: str) -> None:
        if key and len(key) >= 10 and key not in keys:
            keys.append(key)

    add(full)
    add(phone_key(phone))
    if len(full) >= 10:
        add(full[-10:])
    if full.startswith("91") and len(full) == 12:
        add(full[2:])
    elif len(full) == 10 and full[0] in "6789":
        add(f"91{full}")
    return keys


async def otp_pop(
    vendor_id: UUID,
    store_id: Optional[UUID],
    channel: str,
    contact_key: str,
) -> None:
    for scope in _otp_scopes(store_id):
        await _otp_delete(_redis_key(vendor_id, scope, channel, contact_key))


def generate_code() -> str:
    return f"{secrets.randbelow(900000) + 100000}"


def mask_email(email: str) -> str:
    local, _, domain = (email or "").partition("@")
    if not domain:
        return email or ""
    if len(local) <= 2:
        return f"{local[0] if local else '*'}***@{domain}"
    return f"{local[0]}{'*' * max(1, len(local) - 2)}{local[-1]}@{domain}"


def mask_phone(phone: str) -> str:
    digits = re.sub(r"\D", "", phone or "")
    if len(digits) <= 4:
        return phone or ""
    return f"{'*' * (len(digits) - 4)}{digits[-4:]}"


async def send_customer_signup_otp(
    db: AsyncSession,
    *,
    vendor_id: UUID,
    store_id: Optional[UUID],
    email: Optional[str] = None,
    phone: Optional[str] = None,
) -> dict:
    """Send a 6-digit OTP to email or phone before customer registration."""
    from app.services.otp_dispatch_helpers import otp_send_extra_fields
    from app.services.phone_otp_service import OtpService
    from app.services.sms_service import normalize_e164, is_valid_e164

    email_norm = email_key(email) if email else ""
    phone_norm = ""
    if phone:
        phone_norm = normalize_e164(phone)
        if not is_valid_e164(phone_norm):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Enter a valid mobile number with country code (e.g. +919876543210)",
            )

    if email_norm and "@" not in email_norm:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Enter a valid email address",
        )
    if not email_norm and not phone_norm:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Provide an email or phone number to receive the OTP",
        )

    # Prefer email when both are provided (SendGrid on prod; SMS needs Twilio).
    channel = "email" if email_norm else "phone"
    destination = email_norm if channel == "email" else phone_norm
    contact = email_norm if channel == "email" else phone_key(phone_norm)

    code = generate_code()
    expires = datetime.now(timezone.utc) + timedelta(seconds=_OTP_TTL_SEC)
    otp_svc = OtpService()

    if channel == "email":
        otp_result = await otp_svc.send_otp(
            destination, channel="email", purpose="customer signup", code=code,
        )
        configured = await otp_svc.is_email_configured_with_vendor(db, vendor_id)
        extra = otp_send_extra_fields(
            otp_result,
            code=code,
            log_tag="customer-signup email otp",
            destination=destination,
            channel="email",
            configured=configured,
            not_configured_detail="Email service is not configured. Contact the store for help.",
            send_error_fallback="Could not send verification email. Check the address and try again.",
        )
    else:
        otp_result = await otp_svc.send_otp(
            destination, channel="sms", purpose="customer signup", code=code,
        )
        configured = await otp_svc.is_sms_configured_with_vendor(db, vendor_id)
        extra = otp_send_extra_fields(
            otp_result,
            code=code,
            log_tag="customer-signup phone otp",
            destination=destination,
            channel="sms",
            configured=configured,
            not_configured_detail="SMS service is not configured. Contact the store for help.",
            send_error_fallback="Could not send SMS to this number. Check the number and try again.",
        )

    entry = (
        {"verify": True, "expires_at": expires}
        if otp_result.via_verify and otp_result.sent
        else {"code": code, "expires_at": expires}
    )
    # Phone: write every format (10-digit and 91…) so verify finds this send
    # even if the centre header changed.
    contacts = phone_lookup_keys(destination) if channel == "phone" else [contact]
    for contact_key in contacts or [contact]:
        await otp_set(vendor_id, store_id, channel, contact_key, entry)

    return {
        "sent": True,
        "channel": channel,
        "to": mask_email(destination) if channel == "email" else mask_phone(destination),
        "expires_at": expires.isoformat(),
        **extra,
    }


async def verify_customer_signup_otp(
    *,
    vendor_id: UUID,
    store_id: Optional[UUID],
    email: Optional[str],
    phone: Optional[str],
    code: str,
    db: Optional[AsyncSession] = None,
) -> None:
    """Validate and consume the signup OTP for this vendor/BU contact."""
    from app.services.phone_otp_service import OtpService
    from app.services.sms_service import normalize_e164

    otp = (code or "").strip()
    if len(otp) != 6 or not otp.isdigit():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Enter the 6-digit OTP sent to your email or phone",
        )

    candidates: list[tuple[str, str, str]] = []
    if email:
        ek = email_key(email)
        if ek:
            candidates.append(("email", ek, ek))
    if phone:
        phone_norm = normalize_e164(phone)
        for key in phone_lookup_keys(phone):
            candidates.append(("phone", key, phone_norm or phone))

    if not candidates:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Email or phone is required",
        )

    now = datetime.now(timezone.utc)
    saw_entry = False
    saw_mismatch = False
    phone_keys = [contact for channel, contact, _dest in candidates if channel == "phone"]
    extra_stores = await _vendor_store_ids(db, vendor_id) if db is not None else []

    seen: set[tuple[str, str]] = set()
    for channel, contact, destination in candidates:
        dedupe = (channel, contact)
        if dedupe in seen:
            continue
        seen.add(dedupe)

        for scope, entry in await otp_entries(
            vendor_id, store_id, channel, contact, extra_store_ids=extra_stores,
        ):
            saw_entry = True
            exp = entry.get("expires_at")
            if exp and exp.tzinfo is None:
                exp = exp.replace(tzinfo=timezone.utc)
            if exp and exp < now:
                await _otp_delete(_redis_key(vendor_id, scope, channel, contact))
                continue

            approved = False
            if entry.get("verify"):
                check = await OtpService().verify_otp(
                    destination, otp, channel=("email" if channel == "email" else "sms"),
                )
                approved = bool(check.approved)
            else:
                stored = str(entry.get("code") or "").strip()
                approved = len(stored) == 6 and stored == otp

            if not approved:
                saw_mismatch = True
                continue

            clear_scopes: list[Optional[UUID]] = []
            for scope_id in list(_otp_scopes(store_id)) + list(extra_stores):
                if scope_id not in clear_scopes:
                    clear_scopes.append(scope_id)
            if None not in clear_scopes:
                clear_scopes.append(None)
            keys_to_clear = phone_keys if channel == "phone" else [contact]
            for key in keys_to_clear:
                for scope_id in clear_scopes:
                    await _otp_delete(_redis_key(vendor_id, scope_id, channel, key))
            return

    if saw_entry and not saw_mismatch:
        detail = "OTP has expired — request a new code"
    elif saw_mismatch:
        detail = "Invalid or expired OTP"
    else:
        detail = "Invalid or expired OTP. Request a new code and try again."
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)

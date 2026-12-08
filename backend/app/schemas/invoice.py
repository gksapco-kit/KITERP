from pydantic import BaseModel, Field
from typing import Optional, List
from enum import Enum


class InvoiceType(str, Enum):
    ESTIMATE = "estimate"
    INVOICE = "invoice"
    RECEIPT = "receipt"
    CREDIT_NOTE = "credit_note"


class InvoiceStatus(str, Enum):
    DRAFT = "draft"
    SENT = "sent"
    PAID = "paid"
    PARTIALLY_PAID = "partially_paid"
    OVERDUE = "overdue"
    CANCELLED = "cancelled"


class QuotationExtraFieldType(str, Enum):
    TEXT = "text"
    EMAIL = "email"
    PHONE = "phone"
    LINK = "link"
    IMAGE = "image"


class QuotationExtraField(BaseModel):
    id: Optional[str] = None
    label: str = Field(min_length=1, max_length=120)
    type: QuotationExtraFieldType = QuotationExtraFieldType.TEXT
    value: str = ""
    values: Optional[List[str]] = None


class InvoiceLineItem(BaseModel):
    name: str
    description: Optional[str] = None
    hsn_sac: Optional[str] = None
    qty: float = Field(ge=0)
    rate: float = Field(ge=0)
    discount: float = 0
    tax_rate: float = 0  # overall tax rate (e.g. 18 for 18%)
    image_url: Optional[str] = None
    product_id: Optional[str] = None
    variant_id: Optional[str] = None


class InvoiceAdditionalCharge(BaseModel):
    id: Optional[str] = None
    name: str = Field(min_length=1, max_length=120)
    amount: float = Field(gt=0)
    tax_rate: float = Field(default=18, ge=0, le=100)


class InitialPaymentOnCreate(BaseModel):
    amount: float = Field(gt=0)
    payment_method: str = "cash"
    reference: Optional[str] = None
    notes: Optional[str] = None


class InvoiceCreate(BaseModel):
    invoice_type: InvoiceType = InvoiceType.INVOICE
    store_id: Optional[str] = None
    customer_id: Optional[str] = None
    sales_area_id: Optional[str] = None
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    customer_phone: Optional[str] = None
    customer_gstin: Optional[str] = None
    billing_address: Optional[dict] = None
    shipping_address: Optional[dict] = None
    items: List[InvoiceLineItem]
    additional_charges: List[InvoiceAdditionalCharge] = Field(default_factory=list)
    discount_amount: float = 0
    place_of_supply: Optional[str] = None
    is_inter_state: bool = False
    invoice_date: Optional[str] = None
    posting_date: Optional[str] = None
    due_date: Optional[str] = None
    payment_terms: Optional[str] = None
    notes: Optional[str] = None
    terms_and_conditions: Optional[str] = None
    order_id: Optional[str] = None
    order_number: Optional[str] = None
    extra_fields: Optional[List[QuotationExtraField]] = None
    # Per-create overrides; saved template defaults apply when omitted
    number_prefix: Optional[str] = None
    number_suffix: Optional[str] = None
    # Optional sequence segment (1–999999); omit for auto next number in the FY
    number_sequence: Optional[int] = Field(default=None, ge=1, le=999999)
    initial_payment: Optional[InitialPaymentOnCreate] = None


class InvoiceUpdate(BaseModel):
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    customer_phone: Optional[str] = None
    customer_gstin: Optional[str] = None
    sales_area_id: Optional[str] = None
    billing_address: Optional[dict] = None
    shipping_address: Optional[dict] = None
    items: Optional[List[InvoiceLineItem]] = None
    additional_charges: Optional[List[InvoiceAdditionalCharge]] = None
    discount_amount: Optional[float] = None
    place_of_supply: Optional[str] = None
    is_inter_state: Optional[bool] = None
    invoice_date: Optional[str] = None
    posting_date: Optional[str] = None
    due_date: Optional[str] = None
    payment_terms: Optional[str] = None
    notes: Optional[str] = None
    terms_and_conditions: Optional[str] = None
    status: Optional[InvoiceStatus] = None
    extra_fields: Optional[List[QuotationExtraField]] = None


class InvoiceConvert(BaseModel):
    """Convert estimate to invoice."""
    pass


class RecordPayment(BaseModel):
    amount: float = Field(gt=0)
    payment_method: str = "cash"
    reference: Optional[str] = None
    notes: Optional[str] = None


class InvoiceResponse(BaseModel):
    id: str
    vendor_id: str
    vendor_slug: Optional[str] = None
    vendor_logo_url: Optional[str] = None
    customer_id: Optional[str] = None
    sales_area_id: Optional[str] = None
    order_id: Optional[str] = None
    order_number: Optional[str] = None
    invoice_number: str
    invoice_type: str
    document_type: str
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    customer_phone: Optional[str] = None
    customer_gstin: Optional[str] = None
    billing_address: Optional[dict] = None
    shipping_address: Optional[dict] = None
    vendor_name: Optional[str] = None
    vendor_gstin: Optional[str] = None
    vendor_pan: Optional[str] = None
    vendor_address: Optional[dict] = None
    items: list
    item_count: int
    subtotal: float
    additional_charges: list = Field(default_factory=list)
    discount_amount: float
    taxable_amount: float
    cgst_amount: float
    sgst_amount: float
    igst_amount: float
    total_tax: float
    round_off: float
    total: float
    amount_paid: float
    balance_due: float
    financial_year: Optional[str] = None
    status: str
    invoice_date: Optional[str] = None
    posting_date: Optional[str] = None
    due_date: Optional[str] = None
    payment_terms: Optional[str] = None
    is_gst: bool
    place_of_supply: Optional[str] = None
    is_inter_state: bool
    notes: Optional[str] = None
    terms_and_conditions: Optional[str] = None
    extra_fields: Optional[list] = None
    reference_invoice_id: Optional[str] = None
    converted_from_id: Optional[str] = None
    einvoice_status: Optional[str] = None
    einvoice_irn: Optional[str] = None
    einvoice_ack_no: Optional[str] = None
    einvoice_ack_dt: Optional[str] = None
    einvoice_error: Optional[str] = None
    einvoice_signed_qr: Optional[str] = None
    einvoice_qr_image: Optional[str] = None
    created_by: Optional[str] = None
    created_at: Optional[str] = None
    updated_at: Optional[str] = None

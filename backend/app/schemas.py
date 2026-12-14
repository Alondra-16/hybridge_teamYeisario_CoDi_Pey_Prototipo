from datetime import datetime, timezone
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

EMAIL_RE = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"


def _con_zona(v: Optional[datetime]):
    # si mandan fecha sin zona la tomamos como UTC
    if v is not None and v.tzinfo is None:
        return v.replace(tzinfo=timezone.utc)
    return v


class RegistroIn(BaseModel):
    nombre: str = Field(min_length=2, max_length=80)
    email: str = Field(pattern=EMAIL_RE)
    password: str = Field(min_length=6, max_length=72)
    rol: Literal["comprador", "comerciante"]


class LoginIn(BaseModel):
    email: str = Field(pattern=EMAIL_RE)
    password: str


class PerfilUpdate(BaseModel):
    nombre: str = Field(min_length=2, max_length=80)
    email: str = Field(pattern=EMAIL_RE, max_length=254)
    password_actual: Optional[str] = Field(default=None, max_length=72)

    @field_validator("nombre", "email", mode="before")
    @classmethod
    def limpiar(cls, v):
        return v.strip() if isinstance(v, str) else v


class PasswordUpdate(BaseModel):
    password_actual: str = Field(min_length=1, max_length=72)
    password_nueva: str = Field(min_length=8, max_length=72)

    @field_validator("password_nueva")
    @classmethod
    def validar_bytes(cls, v):
        if len(v.encode("utf-8")) > 72:
            raise ValueError("La contraseña nueva no puede superar 72 bytes")
        return v


class EstablecimientoIn(BaseModel):
    nombre: str = Field(min_length=2, max_length=100)
    direccion: str = Field(min_length=3, max_length=200)
    telefono: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None


class ProductoIn(BaseModel):
    establecimiento_id: int
    nombre: str = Field(min_length=2, max_length=100)
    descripcion: Optional[str] = None
    categoria: Optional[str] = None
    imagen_url: Optional[str] = None
    precio_original: float = Field(gt=0)
    stock: int = Field(ge=0)
    caduca_en: datetime

    _zona = field_validator("caduca_en")(_con_zona)


class ProductoUpdate(BaseModel):
    nombre: Optional[str] = None
    descripcion: Optional[str] = None
    categoria: Optional[str] = None
    imagen_url: Optional[str] = None
    precio_original: Optional[float] = Field(default=None, gt=0)
    stock: Optional[int] = Field(default=None, ge=0)
    caduca_en: Optional[datetime] = None
    activo: Optional[bool] = None

    _zona = field_validator("caduca_en")(_con_zona)


class ItemIn(BaseModel):
    producto_id: int
    cantidad: int = Field(ge=1, le=50)


class PedidoIn(BaseModel):
    items: list[ItemIn] = Field(min_length=1, max_length=30)


class ValidarCodigoIn(BaseModel):
    establecimiento_id: int
    codigo: str = Field(min_length=4, max_length=8)


# lo que usa el modulo de pagos
class ReferenciaIn(BaseModel):
    pedido_id: int
    referencia: str


class ConfirmarPagoIn(BaseModel):
    pedido_id: int
    referencia: Optional[str] = None
    monto: float = Field(gt=0)


class PagoFallidoIn(BaseModel):
    pedido_id: int


class CarritoCantidadIn(BaseModel):
    cantidad: int = Field(ge=1, le=50)


class CarritoCheckoutIn(BaseModel):
    establecimiento_id: Optional[int] = None
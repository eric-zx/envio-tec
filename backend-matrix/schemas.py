from pydantic import BaseModel, field_validator
from datetime import date
from typing import List

class LoginSchema(BaseModel):
    login: str
    senha: str

class EnvioItemSchema(BaseModel):
    estado: str
    quantidade: int
    operadoras: str

class EnvioCreate(BaseModel):
    data_envio: date
    itens: List[EnvioItemSchema]

    @field_validator('itens')
    @classmethod
    def validar_6_estados(cls, v):
        estados_obrigatorios = {"DF", "RO", "PB", "AP", "TO", "AL"}
        estados_recebidos = {item.estado.upper() for item in v}
        if not estados_obrigatorios.issubset(estados_recebidos):
            faltam = estados_obrigatorios - estados_recebidos
            raise ValueError(f"Erro: Faltam os estados: {', '.join(faltam)}")
        return v

class EnvioResponse(BaseModel):
    id: int
    data_envio: date
    status: str
    class Config:
        from_attributes = True
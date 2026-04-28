from sqlalchemy import Column, Integer, String, Date, ForeignKey
from sqlalchemy.orm import relationship
from database import Base
from datetime import datetime

class Envio(Base):
    __tablename__ = "envios"

    id = Column(Integer, primary_key=True, index=True)
    data_envio = Column(Date, nullable=False)
    status = Column(String, default="Finalizado")

    # Relacionamento: Um envio tem múltiplos itens (estados)
    itens = relationship("EnvioItem", back_populates="envio", cascade="all, delete-orphan")

class EnvioItem(Base):
    __tablename__ = "envio_itens"

    id = Column(Integer, primary_key=True, index=True)
    envio_id = Column(Integer, ForeignKey("envios.id"))
    estado = Column(String, nullable=False) # Ex: DF, RO, PB...
    quantidade = Column(Integer, nullable=False)
    operadoras = Column(String, nullable=False) # Ex: CLARO/VIVO

    envio = relationship("Envio", back_populates="itens")

# Nova tabela para controlar quanto você tem de cada chip
class M2MEstoque(Base):
    __tablename__ = "estoque_chips"

    id = Column(Integer, primary_key=True, index=True)
    operadora = Column(String, unique=True, nullable=False) # CLARO, VIVO ou TIM
    quantidade = Column(Integer, default=0)
    data_ultima_atualizacao = Column(Date, default=datetime.now().date())

# Nova tabela para as solicitações automáticas de falta de chip
class M2MSolicitacao(Base):
    __tablename__ = "solicitacoes_chips"

    id = Column(Integer, primary_key=True, index=True)
    estado = Column(String, nullable=False)
    operadora = Column(String, nullable=False)
    quantidade_faltante = Column(Integer, nullable=False)
    data_solicitacao = Column(Date, default=datetime.now().date())
    status = Column(String, default="Pendente") # Pendente ou Concluído
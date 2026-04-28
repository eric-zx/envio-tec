import json
import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, Dict, List
from datetime import datetime

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Centralização dos nomes dos arquivos conforme suas imagens
FILES = {
    "inventario": "db_inventario.json",
    "estoque": "db_estoque.json",
    "historico_final": "db_historico_final.json",
    "solicitacoes_chips": "db_solicitacoes.json"
}

# Mapa de operadoras oficial do sistema
MAPA_OPERADORAS = {
    "RO": ["CLARO", "VIVO"],
    "DF": ["CLARO", "VIVO"],
    "TO": ["CLARO", "VIVO"],
    "AP": ["CLARO", "VIVO"],
    "AL": ["CLARO", "TIM"],
    "PB": ["CLARO", "TIM"]
}


def carregar(arq, default):
    if os.path.exists(arq):
        with open(arq, 'r', encoding='utf-8') as f:
            try:
                return json.load(f)
            except:
                return default
    return default


def salvar(arq, dados):
    with open(arq, 'w', encoding='utf-8') as f:
        json.dump(dados, f, indent=4, ensure_ascii=False)


# --- ROTAS DE GESTÃO DE EQUIPAMENTOS (PÁTIO) ---

@app.get("/subitens-data")
def get_subitens():
    return carregar(FILES["estoque"], {
        "travas": 0, "fontes": 0,
        "chips_claro": 0, "chips_vivo": 0, "chips_tim": 0,
        "data_atualizacao": "", "observacoes": ""
    })


@app.post("/save-subitens")
def save_subitens(data: dict):
    salvar(FILES["estoque"], data)
    return {"ok": True, "msg": "Estoque sincronizado"}


# --- ROTAS DE PREVISÃO (INVENTÁRIO) ---

@app.get("/inventory-data")
def get_inventory():
    return carregar(FILES["inventario"], [])


@app.post("/update-inventory")
def update_inventory(data: dict):
    """
    Atualizado: Agora recebe o campo 'alertaEstoque' vindo do frontend
    para marcar previsões que foram salvas mesmo sem saldo no pátio.
    """
    dados = carregar(FILES["inventario"], [])

    # Se não houver ID (novo registro), gera um baseado no timestamp
    if not data.get("id"):
        data["id"] = int(datetime.now().timestamp())

    # Atualiza se existir ou adiciona se for novo
    encontrado = False
    for i, item in enumerate(dados):
        if item.get("id") == data["id"]:
            dados[i] = data
            encontrado = True
            break

    if not encontrado:
        dados.append(data)

    salvar(FILES["inventario"], dados)
    return {"ok": True}


@app.delete("/delete-inventory/{item_id}")
def delete_inventory(item_id: int):
    dados = carregar(FILES["inventario"], [])
    dados = [i for i in dados if i["id"] != item_id]
    salvar(FILES["inventario"], dados)
    return {"ok": True}


# --- ENVIO FINAL E HISTÓRICO ---

@app.post("/save-envio-final")
def save_hist(data: dict):
    dados_envio = carregar(FILES["historico_final"], [])
    estoque = get_subitens()
    solicitacoes = carregar(FILES["solicitacoes_chips"], [])

    estados_data = data.get("estados", {})

    # Se for um novo registro, realiza o abate real do estoque
    if not data.get("id"):
        for estado_sigla, detalhes in estados_data.items():
            qtd_aparelhos = int(detalhes.get("tz", 0))

            # Abate físico de Travas e Fontes
            estoque["travas"] = max(0, estoque["travas"] - int(detalhes.get("travas", 0)))
            estoque["fontes"] = max(0, estoque["fontes"] - int(detalhes.get("fontes", 0)))

            if qtd_aparelhos > 0 and estado_sigla in MAPA_OPERADORAS:
                for op in MAPA_OPERADORAS[estado_sigla]:
                    op_key = f"chips_{op.lower()}"
                    if estoque.get(op_key, 0) >= qtd_aparelhos:
                        estoque[op_key] -= qtd_aparelhos
                    else:
                        falta = qtd_aparelhos - estoque.get(op_key, 0)
                        estoque[op_key] = 0
                        solicitacoes.append({
                            "id": int(datetime.now().timestamp() + len(solicitacoes)),
                            "data": datetime.now().strftime("%d/%m/%Y %H:%M"),
                            "estado": estado_sigla,
                            "operadora": op,
                            "quantidade_faltante": falta,
                            "status": "Falta no Envio Final"
                        })

        salvar(FILES["estoque"], estoque)
        salvar(FILES["solicitacoes_chips"], solicitacoes)
        data["id"] = int(datetime.now().timestamp())

    data["data_registro"] = datetime.now().strftime("%d/%m/%Y %H:%M")

    # Logica de Upsert no histórico final
    ids_existentes = [x["id"] for x in dados_envio]
    if data.get("id") in ids_existentes:
        for i, item in enumerate(dados_envio):
            if item["id"] == data["id"]:
                dados_envio[i] = data
    else:
        dados_envio.append(data)

    salvar(FILES["historico_final"], dados_envio)
    return {"ok": True}


@app.get("/historico-envio-final")
def get_historico():
    return carregar(FILES["historico_final"], [])


@app.delete("/delete-envio-final/{item_id}")
def delete_final(item_id: int):
    dados = carregar(FILES["historico_final"], [])
    dados = [i for i in dados if i["id"] != item_id]
    salvar(FILES["historico_final"], dados)
    return {"ok": True}


if __name__ == "__main__":
    import uvicorn

    # Executa na porta 8000 conforme seu frontend está buscando
    uvicorn.run(app, host="127.0.0.1", port=8000)
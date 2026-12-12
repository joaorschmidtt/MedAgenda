#!/usr/bin/env python3
"""Resumo dos resultados do JMeter (.jtl em CSV) do MedAgenda.

Uso:
  python3 resumo_jtl.py resultados/carga.jtl
  python3 resumo_jtl.py resultados/stress.jtl --degraus
  python3 resumo_jtl.py resultados/stress-ate-800.jtl --degraus --ate-800

Sem --degraus: uma linha por requisição (modelo da tabela 3.3).
Com --degraus: uma linha por degrau do teste de stress (janelas de 2 min),
para as requisições 05 e 06 (RNF03) e para o total.
  stress.jmx: 50, 100, 200, 400, 600, ... 2000 usuários (12 degraus) e 3 min de recuperação com 50.
  stress-ate-800.jmx (--ate-800): 50, 100, 200, 400, 600, 800 usuários e 3 min de recuperação com 50.
Critérios: RNF03 = p95 < 800 ms e erros < 1%; ruptura = erros > 5% ou p95 > 5 s.
"""
import csv
import math
import sys

RNF03_P95_MS = 800
RNF03_ERRO_PCT = 1.0
RUPTURA_P95_MS = 5000
RUPTURA_ERRO_PCT = 5.0
DEGRAU_S = 120
RECUPERACAO_S = 180
USUARIOS_STRESS = [50, 100, 200] + list(range(400, 2001, 200))
USUARIOS_ATE_800 = [50, 100, 200, 400, 600, 800]


def montar_degraus(usuarios):
    """(nome, usuarios, inicio_s, fim_s) de cada degrau e da recuperação."""
    degraus = [(str(i + 1), u, i * DEGRAU_S, (i + 1) * DEGRAU_S) for i, u in enumerate(usuarios)]
    fim = len(usuarios) * DEGRAU_S
    degraus.append(("Recuperação", 50, fim, fim + RECUPERACAO_S))
    return degraus


def ler(caminho):
    with open(caminho, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def percentil(valores, p):
    if not valores:
        return 0
    v = sorted(valores)
    k = max(0, math.ceil(p / 100 * len(v)) - 1)
    return v[k]


def estatisticas(linhas):
    if not linhas:
        return None
    tempos = [int(l["elapsed"]) for l in linhas]
    erros = sum(1 for l in linhas if l["success"] != "true")
    ts = [int(l["timeStamp"]) for l in linhas]
    fim = max(int(l["timeStamp"]) + int(l["elapsed"]) for l in linhas)
    duracao = max((fim - min(ts)) / 1000, 1)
    return {
        "amostras": len(linhas),
        "media": sum(tempos) / len(tempos),
        "p95": percentil(tempos, 95),
        "erros": 100 * erros / len(linhas),
        "vazao": len(linhas) / duracao,
        "usuarios": max(int(l["allThreads"]) for l in linhas),
    }


def situacao(s):
    if s["erros"] > RUPTURA_ERRO_PCT or s["p95"] > RUPTURA_P95_MS:
        return "Ruptura"
    if s["p95"] < RNF03_P95_MS and s["erros"] < RNF03_ERRO_PCT:
        return "Atende"
    return "Não atende"


def fmt(n, casas=0):
    return f"{n:,.{casas}f}".replace(",", "X").replace(".", ",").replace("X", ".")


def por_requisicao(linhas):
    print("| Requisição | Usuários (pico) | Amostras | Média (ms) | p95 (ms) | Erros (%) | Vazão (req/s) | RNF03 |")
    print("|---|---|---|---|---|---|---|---|")
    rotulos = sorted({l["label"] for l in linhas})
    for r in rotulos + ["TOTAL"]:
        sub = linhas if r == "TOTAL" else [l for l in linhas if l["label"] == r]
        s = estatisticas(sub)
        rnf = situacao(s) if "RNF03" in r else "—"
        if rnf == "Ruptura":
            rnf = "Não atende"
        print(f"| {r} | {s['usuarios']} | {s['amostras']} | {fmt(s['media'])} | {fmt(s['p95'])} | {fmt(s['erros'], 2)} | {fmt(s['vazao'], 1)} | {rnf} |")


def por_degrau(linhas, degraus):
    t0 = min(int(l["timeStamp"]) for l in linhas)
    for alvo in ("05 Horários livres (RNF03)", "06 Agenda do dia (RNF03)", "TOTAL"):
        print(f"\n### {alvo}\n")
        print("| Degrau | Usuários | Amostras | Média (ms) | p95 (ms) | Erros (%) | Vazão (req/s) | Situação |")
        print("|---|---|---|---|---|---|---|---|")
        for nome, usuarios, ini, fim in degraus:
            sub = [l for l in linhas if ini * 1000 <= int(l["timeStamp"]) - t0 < fim * 1000
                   and (alvo == "TOTAL" or l["label"] == alvo)]
            s = estatisticas(sub)
            if not s:
                print(f"| {nome} | {usuarios} | 0 | — | — | — | — | — |")
                continue
            s["vazao"] = len(sub) / (fim - ini)
            print(f"| {nome} | {usuarios} | {s['amostras']} | {fmt(s['media'])} | {fmt(s['p95'])} | {fmt(s['erros'], 2)} | {fmt(s['vazao'], 1)} | {situacao(s)} |")
    erros = {}
    for l in linhas:
        if l["success"] != "true":
            chave = (l["label"], l["responseCode"], (l["responseMessage"] or l["failureMessage"])[:60])
            erros[chave] = erros.get(chave, 0) + 1
    print("\n### Erros por requisição\n")
    if not erros:
        print("Nenhum erro registrado.")
    for (rot, cod, msg), n in sorted(erros.items(), key=lambda x: -x[1])[:15]:
        print(f"- {rot} · {cod} · {msg}: {n}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    dados = ler(sys.argv[1])
    print(f"Arquivo: {sys.argv[1]} · {len(dados)} amostras\n")
    if "--degraus" in sys.argv:
        usuarios = USUARIOS_ATE_800 if "--ate-800" in sys.argv else USUARIOS_STRESS
        por_degrau(dados, montar_degraus(usuarios))
    else:
        por_requisicao(dados)

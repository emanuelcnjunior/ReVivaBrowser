"""Verifica o conteúdo local diretamente, sem proxy do ambiente."""
from http.client import HTTPConnection

with open("/site/index.html", "rb") as arquivo:
    esperado = arquivo.read()
conexao = HTTPConnection("127.0.0.1", 8000, timeout=4)
try:
    conexao.request("GET", "/")
    resposta = conexao.getresponse()
    if resposta.status != 200:
        raise SystemExit(f"Falha no alvo: HTTP {resposta.status}")
    if not esperado or resposta.read() != esperado:
        raise SystemExit("Conteúdo recebido difere de /site/index.html")
    print("Alvo pronto, HTTP 200")
finally:
    conexao.close()

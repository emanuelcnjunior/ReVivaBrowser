# ReViva Browser

Navegação moderna para dispositivos de outras gerações.

**V1.0 em preparação** para iPad Air 1 com Safari no iOS 12.5.8, sem jailbreak. [Estudo e decisão técnica](docs/viabilidade.md) · [Protocolo de ensaio](docs/poc.md)

O repositório contém o alvo de teste da fase 2. Ainda não há navegador remoto, autenticação nem serviço na porta 8787. Use um diretório exclusivo, previsto em /opt/reviva-browser. Não conecte o projeto às redes ou volumes do Komga iPad.

No Linux de destino, execute o inventário somente de leitura. Para testar a lógica da página use Node.js 22 ou posterior. Para subir apenas o alvo isolado use Docker Compose v2.

```sh
./scripts/inventario.sh
node --test tests/*.test.js
docker compose config --quiet
docker compose up -d --wait alvo
docker compose exec -T alvo python -c "import urllib.request; print(urllib.request.urlopen('http://alvo:8000/').status)"
docker compose down
```

O endereço interno http://alvo:8000/ será usado pelo Chromium. O JavaScript moderno nessa página é intencional. O cliente Safari terá código separado. O Compose de ensaio não guarda dados. Scripts de instalação e atualização do navegador dependerão da definição dos volumes, migrações e limites após a PoC.

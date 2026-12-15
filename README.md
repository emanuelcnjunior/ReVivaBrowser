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

## Ensaio de captura no servidor

Em um checkout atualizado, com Docker Compose, execute em horário de baixa carga. Confira antes o espaço disponível no armazenamento do Docker.

```sh
df -h "$(docker info --format '{{.DockerRootDir}}')"
docker compose --profile benchmark config --quiet &&
docker compose --profile benchmark up --build --abort-on-container-exit --exit-code-from captura captura
```

O perfil inicia somente o alvo sintético e o executor em rede interna. O ensaio verifica toque, texto e rolagem e imprime duas linhas JSON. Para cada perfil, descarta uma captura de aquecimento e mede 30 capturas JPEG via CDP. Os tempos p50 e p95 incluem a entrega ao Node. O tamanho médio é do JPEG. Esses resultados não medem streaming, Wi-Fi nem pintura no iPad.

Se o sandbox falhar, mantenha-o ativo e registre o erro para revisar namespaces e seccomp. Após o ensaio, use `docker compose --profile benchmark down` para remover os containers de teste.

### Se o alvo ficar unhealthy

Execute `./scripts/diagnostico.sh` antes de recriar o container. A saída inclui o histórico das verificações de saúde que fica fora de docker logs. A captura aguarda o alvo saudável. Ao modificar a página de ensaio, reconstrua a imagem com `docker compose up -d --build --wait alvo`.

### Sandbox do Chromium

Somente captura utiliza config/seccomp-chromium.json. Perfil derivado do [Moby](https://github.com/moby/profiles/blob/8c7b0d245fcc96dcb12ded02e1c2a976933cda90/seccomp/default.json), licença Apache 2.0 em config/LICENSE-moby. Alteração do ReViva em 15/12/2026, com uma regra adicional para clone, setns e unshare conforme [Playwright](https://playwright.dev/docs/docker). Isso amplia as chamadas permitidas ao executor para criar namespaces. Revisar o perfil ao atualizar o Docker. Mantemos usuário node, capabilities removidas, no-new-privileges e sandbox do Chromium. Se persistir a falha, execute ./scripts/diagnostico.sh logo após o ensaio para verificar limites do kernel e recusas do AppArmor.

O perfil também permite a chamada chroot sem exigir CAP_SYS_CHROOT na configuração inicial do container. O [Chromium](https://github.com/chromium/chromium/blob/main/sandbox/linux/services/credentials.cc) usa essa chamada dentro do próprio namespace ao iniciar o sandbox. A regra seccomp permite a chamada para todos os processos de captura. O kernel continua verificando as permissões no namespace correspondente. O Compose mantém cap_drop ALL.

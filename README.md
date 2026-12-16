# ReViva Browser

Navegação moderna para dispositivos de outras gerações.

**V1.0 para uso na rede local** · iPad Air 1 com Safari no iOS 12.5.8, sem jailbreak. [Estudo técnico](docs/viabilidade.md) · [Ensaios](docs/poc.md)

## Instalar ou atualizar

No servidor 192.168.0.10, use um checkout exclusivo em /opt/reviva-browser. Na primeira instalação, clone a branch main do repositório nesse diretório vazio. Não conecte redes ou volumes do Komga iPad.

```sh
cd /opt/reviva-browser
git pull --ff-only origin main && ./scripts/ipad.sh
```

O script reconstrói as imagens alteradas, recria o gateway e imprime o novo código. Para uma implantação limpa, execute `./scripts/ipad.sh parar` antes de atualizar. O perfil interativo reinicia os serviços após reinicialização do Docker, salvo parada explícita. Para gerar outro código e descartar a sessão anterior, pare e inicie novamente. Use `./scripts/ipad.sh logs` para diagnóstico.

Abra http://192.168.0.10:8787 no Safari. Para aproveitar melhor a tela, use Compartilhar → Adicionar à Tela de Início e abra pelo ícone. O botão de expansão oculta a barra do ReViva. O botão flutuante a restaura. O Safari controla suas próprias barras.

**Uso individual em LAN confiável.** O trecho iPad–gateway usa HTTP sem criptografia e transmite o código em cada pedido autenticado. Não use contas, senhas ou dados sensíveis. Quem tem o código pode controlar a mesma página. Não publique a porta na internet.

## Navegar

- Digite um domínio como globo.com, um endereço HTTPS ou termos para pesquisar no Google. A pesquisa envia os termos ao Google. Sites podem exigir recursos indisponíveis ou recusar o navegador automatizado.
- Toque no campo remoto e depois no ícone de teclado para inserir texto. Enter envia o texto e aciona a tecla no site. Na Biblioteca, o teclado busca no catálogo.
- O símbolo do ReViva abre o início. As setas reabrem endereços da sessão. O histórico recente guarda os seis últimos destinos sem consulta ou fragmento. Favoritos guardam o endereço selecionado completo. Ambos usam o armazenamento local do Safari. O menu permite limpar os recentes, reiniciar a página e consultar os tempos.
- O Chromium redimensiona a página conforme a área do Safari. A barra ocupa 52 px. Para controlar o consumo, o quadro é limitado a 1,1 milhão de pixels e 1280 por eixo. O alvo de teste conserva uma margem adicional para prévia local. A Biblioteca e a web usam a área visível.
- A sessão remota fecha após 15 minutos de inatividade. Trocar entre web, Biblioteca e teste descarta o contexto anterior. Após uma interação, o cliente busca alguns quadros adicionais para conteúdo assíncrono. A transmissão sob demanda não oferece vídeo contínuo ou áudio.

## Limites da navegação

O Chromium roda com sandbox, sem rota direta de internet. O serviço internet aceita túneis para nomes DNS com IPv4 público na porta 443, rejeita endereços privados e especiais e conecta ao IP validado. O navegador filtra as requisições web para HTTPS com GET, HEAD e OPTIONS. WebSockets, pop-ups, downloads e envios por POST ficam indisponíveis. A política exclui DuckDNS da navegação genérica. A Biblioteca usa o serviço de leitura separado, sem publicar portas. A validação de TLS do Chromium permanece ativa.

### Biblioteca

Use o atalho Komga Biblioteca. O serviço faz somente GET por HTTPS para o domínio configurado, recusa redirecionamentos e limita as rotas. Não envia gravações de progresso ou favoritos. O leitor pode exibir um aviso de falha ao salvar. Se a rede resolver o domínio para IP privado ou impedir acesso ao endereço público, o catálogo poderá ficar indisponível.

### Teste de interação

Abra o atalho de teste. Confira o contador de toques, arraste em ambos os eixos, digite “ação” pelo teclado e gire o iPad. Compare a área útil com e sem a barra. Pare a versão interativa antes do benchmark.

## Ensaio sem iPad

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

### Ajustes da versão 1.0.1

Na web pública, o Chromium usa fator de escala 0,8 para reduzir o custo da imagem mantendo as dimensões lógicas da página. Isso pode reduzir a nitidez. A Biblioteca conserva a escala original. A prévia local do arraste pode mostrar faixas temporárias até chegar o quadro seguinte. O botão de início funciona mesmo com uma captura pendente. O próximo destino aguarda a liberação do executor. Se o navegador travar, o servidor encerra a sessão e a próxima atualização abre uma página nova. O estado temporário pode ser perdido.

### Tempo de abertura na versão 1.0.2

Ao iniciar o serviço, o executor prepara o Chromium sem abrir sites. A autenticação repete a preparação se o processo já tiver fechado por inatividade. Isso antecipa o uso de memória. O executor continua fechando após 15 minutos sem atividade. Ao trocar entre web, Biblioteca e teste, o contexto anterior é descartado e o processo pode ser reutilizado.

O menu exibe a última abertura solicitada pela barra ou atalho. **Primeiro quadro** mede do envio ao desenho no iPad. **Preparação** mede a espera residual pelo Chromium e a criação do contexto. **Navegação** mede a espera pelo site antes da captura. Esses dois tempos já fazem parte do primeiro quadro. Para uma página pública, a espera adicional após o início do documento vai até 350 ms ou até o primeiro conteúdo detectado. Um quadro inicial pode estar incompleto. Requisições de mídia na web são bloqueadas. Se ainda houver recursos em andamento após a sequência inicial, o cliente solicita até seis quadros extras, separados por cinco segundos.

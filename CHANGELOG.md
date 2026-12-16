# Histórico


## V1.0.2

- Chromium preparado no início do serviço e após autenticação se estiver ocioso. A troca de aplicação cria um contexto novo no mesmo processo.
- Prévia JPEG mais leve, espera limitada pelo primeiro conteúdo na web e atualização adicional para recursos pendentes.
- Menu com tempos de preparação, navegação e primeiro quadro.

## V1.0.1

- Prévia do arraste na web e na Biblioteca, com qualidade reduzida durante o movimento. A web solicita rasterização a 80% por eixo.
- Início e troca de destino durante requisições pendentes, descarte de respostas antigas e ajuste ao tamanho visível do Safari.
- Redução das esperas fixas e encerramento de operações travadas no Chromium.

## V1.0 • rede local

- Área do Chromium adaptada à orientação e ao tamanho real do Safari. Barra única de 52 px, teclado sob demanda e modo expandido.
- Navegação HTTPS pública através de proxy de saída separado, pesquisa Google e atalho Globo. Biblioteca preservada no caminho dedicado de leitura.
- Favoritos, recentes e reinício da página via menu. Reinício automático do perfil interativo com o Docker.
- Validação local de interface e configuração. A execução integrada desta versão no servidor e no iPad ainda precisa de confirmação.

## Preparação da V1.0 • 2026-12-15

- Pesquisa de viabilidade, arquitetura e protocolo de medição.
- Inventário Linux somente de leitura e alvo sintético isolado em Compose.
- Teste automatizado da lógica do alvo.
- Perfil benchmark opcional para comparar JPEG em 1024 e 768 px com uma sessão isolada.
- Alvo com HTML incorporado à imagem, IPv4 explícito, logs imediatos, verificação direta do conteúdo e diagnóstico de saúde.
- Corrigidas as permissões de travessia de /site e leitura do HTML. O build verifica os dois arquivos com o UID 65534.
- Perfil seccomp dedicado à captura com sandbox e diagnóstico de namespaces, AppArmor e encerramento por falta de memória.
- Ajustada a regra seccomp de chroot para a inicialização do sandbox com cap_drop ALL.
- Primeira medição de captura no servidor e ensaio interativo opcional via scripts/ipad.sh com gateway de acesso temporário, página isolada e cliente ES5.
- Prévia local durante arraste, fila limitada de toques rápidos, captura direta pelo CDP e tempos separados de quadro e JPEG.
- Prévia com margens na página de ensaio para evitar faixas vazias no arraste e preservar o cabeçalho.
- Rolagem curta reutiliza o último quadro do alvo. Toques sincronizam a posição exibida. Indicadores adicionais de tempo do servidor e do Canvas.
- Página inicial com favoritos locais, histórico de aplicações na sessão, barra de destinos autorizados e modo de leitura sem barras do ReViva.
- Integração experimental da Biblioteca com busca e leitor, serviço separado para GET em rotas específicas, sem persistência remota de leitura.

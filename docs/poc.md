# Prova de conceito Cloud

## Antes de dimensionar

Confirmar a chave SSH por canal confiável e rodar scripts/inventario.sh no servidor real. Registrar arquitetura, CPU, RAM disponível em horário de uso, GPU, espaço, cgroups, Engine, Compose, namespaces e porta. Conferir suporte da imagem Chromium à arquitetura. A estação de desenvolvimento não representa o servidor.

Requisitos funcionais iniciais são Linux com Docker Compose, sandbox operacional, capacidade para um Chromium e gateway sem pressionar as demais aplicações, Wi-Fi local estável e iPad físico. Começar sem depender de GPU. Não reservar núcleos nem fixar RAM sem inventário. Medir carga de base e pico incremental por sessão com docker stats e cgroups, incluindo /dev/shm, falhas de memória, throttling e swap. Calcular capacidade pela menor folga de CPU e RAM dividida pelo respectivo pico incremental, preservando margem para o host. Revalidar em concorrência antes de aumentar o limite de uma sessão.

## Sequência

1. Subir o alvo interno conforme README. Adicionar executor e gateway em redes separadas. Abrir somente http://alvo:8000/ no Chromium. Confirmar sandbox, quotas e bloqueio de saída antes de liberar acesso à LAN. Testar rejeição de origem indevida, sessão alheia, credencial expirada e destinos proibidos com serviços simulados.
2. Mostrar primeiro JPEG, contador e estado de conexão. Mapear toque pela caixa real da imagem, descontando margens. Enviar coordenadas normalizadas, aplicar à viewport remota e descartar eventos de orientação antiga. Diferenciar toque de arraste após limiar ajustável, agrupar deltas nos dois eixos e posicionar a roda sobre o elemento. Testar cancelamento e rotação.
3. Oferecer botão de teclado com foco síncrono em campo local durante o gesto. Enviar texto confirmado, tratar composição, apagar e Enter separadamente. Verificar acentos, emoji, colagem, seleção e ocultação do teclado. Não depender de resposta assíncrona para abrir teclado. Testar Safari e atalho Apple separadamente.
4. Na retomada, reconectar com espera crescente limitada, revalidar sessão e solicitar quadro atual. Não repetir toques nem texto. Testar suspensão curta e expiração longa, perda de Wi-Fi e reinício do executor.
5. Após passar no laboratório, testar artigo, dashboard e site moderno autorizados. Somente com destinos aprovados e contas de teste, avaliar Komga oficial, Komga iPad e Home Assistant em leitura. Não modificar serviços existentes.

## Matriz e critérios

Manter layout lógico constante ao variar resolução de captura. Para alta definição configurar escala do dispositivo no Chromium e verificar dimensões JPEG reais. Aumentar somente maxWidth não cria pixels. Uma imagem RGBA 2048×1536 ocupa 12 MiB antes de cópias, contra 3 MiB em 1024×768. Evitar acumular imagens no iPad de 1 GB.

| Perfil | Largura em paisagem | Qualidade JPEG inicial |
|---|---:|---:|
| Econômico | 768 | 45 |
| Equilibrado | 1024 | 60 |
| Alta | 1536 | 70 |
| Retina opcional | 2048 | 75 |

Começar em 1024 e comparar 768. Avançar se houver folga. Para cada perfil registrar revisão, versões, orientação, Wi-Fi e carga concorrente. Repetir três vezes com 10 aberturas frias, 50 toques, 30 s de rolagem e 60 s estáticos por rodada. Comparar cadências de 15 e 30 FPS e inspecionar texto pequeno, cor e artefatos. Repetir o perfil escolhido por 60 min com interação periódica.

- Medir da abertura à barra utilizável e separadamente ao primeiro quadro interativo. Meta de interface até 3 s.
- Filmar dedo e troca de cor do contador juntos, preferencialmente a 120 fps. Calcular diferença em quadros dividida pela taxa da câmera. Publicar mediana e p95, adotando p95 abaixo de 150 ms como critério experimental. RTT de ping não mede toque até pintura.
- Contar quadros distintos apresentados por segundo durante rolagem, conferindo por vídeo e sequências do cliente. Objetivo de 15 a 30 FPS. Anotar descartes, bytes/s em movimento e repouso, CPU, RAM e falhas. Estimar Mbit/s por bytes médios × FPS × 8 / 1000000 antes do overhead.
- Confirmar ausência de imagens repetidas em repouso, crescimento contínuo de memória, travamento ou recarga involuntária. Testar retomada sem duplicação. Registrar falhas e resultados em resultados/ sem dados pessoais.

Se 768 falhar, separar captura, envio, decodificação e pintura antes de trocar o transporte. Se leitura for boa e rolagem insuficiente, priorizar Lite e comparar fatias do WRP. Só promover Cloud a padrão após ensaio físico.

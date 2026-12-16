# Prova de conceito Cloud

## Dimensionamento inicial

O inventário fornecido indica dois núcleos físicos e quatro threads, 11 GiB de RAM com 7,4 GiB disponíveis, 1 GiB de swap em uso e 14 GiB livres em /opt. A porta 8787 não apareceu na consulta. Revalidar antes de publicar. A atividade de swap precisa de amostragem ao longo do tempo.

Começar com uma sessão sem GPU. Limitar captura a 1,5 CPU, 1536 MiB de RAM e 256 MiB de memória compartilhada, sem swap adicional. São tetos experimentais. O alvo tem 0,25 CPU e 96 MiB. As quotas não limitam o build. Conferir espaço no diretório de dados do Docker antes de baixar imagens. Medir carga de base, memória, throttling e swap sob uso antes de ampliar.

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

## Primeira execução no servidor • e84059f

Em 15/12/2026, o operador informou saída 0 da captura e OOM=false nos dois serviços. O alvo respondeu HTTP 200 e saiu com 137 durante a parada solicitada pelo Compose. O executor com sandbox concluiu as verificações de toque simulado, entrada de texto e rolagem programática.

| Perfil | Amostras | p50 | p95 | JPEG médio |
|---|---:|---:|---:|---:|
| 1024 × 768, qualidade 60 | 30 | 101 ms | 146 ms | 19.804 bytes |
| 768 × 576, qualidade 45 | 30 | 143 ms | 282 ms | 12.087 bytes |

A segunda série redimensionou a mesma viewport de 1024 px. Os arquivos ficaram 39% menores. Ordem fixa, escala e qualidade variaram entre séries e a carga do host não foi registrada. Não se pode atribuir a diferença de tempo a uma causa específica. Escolhemos 1024 para o primeiro teste interativo. A mediana já ultrapassa o orçamento de 66,7 ms por quadro para 15 FPS sequenciais. Testar captura contínua via CDP separadamente. Não houve medição de FPS ou latência no iPad nessa rodada.

## Retorno do iPad • 9f05d51

O operador confirmou toque, envio de texto, rotação e atraso perceptível no arraste. O indicador exibiu 249 ms em uma interação. Esse valor isolado inclui o transporte e o desenho no Canvas e não estima a mediana. O contador chegou a três. A versão descartava toques recebidos enquanto aguardava o quadro anterior.

Na segunda rodada, conferir cinco toques rápidos a partir de zero. Depois, arrastar verticalmente nos dois sentidos, soltar e verificar se a imagem se estabiliza sem saltar. A prévia local desloca até 256 px do último quadro por eixo. Podem aparecer faixas vazias nas bordas até a chegada do JPEG. O tratamento do cabeçalho fixo é específico do alvo sintético. Anotar cinco pares de tempos após a inicialização. Quadro mede da requisição até o desenho e JPEG mede somente a chamada CDP de captura no executor. A diferença inclui processamento do evento, gateway, rede e decodificação. Nenhum inclui a espera anterior ao envio.

## Prévia com margens

Na versão 19dc8a3, o operador relatou melhora perceptível no arraste, mas ainda via a tela sendo redesenhada. Para testar a hipótese de que as bordas vazias contribuíam, a sessão interativa agora recorta 1024 × 768 de um JPEG 1280 × 1152. No centro da página há 128 px de reserva de cada lado e 192 px acima e abaixo. O cabeçalho do alvo é recortado separadamente. A prévia para no limite da imagem disponível até chegar outro quadro. A captura contém 87,5% mais pixels. Comparar os indicadores Quadro e JPEG, sem presumir ganho de latência. Verificar inversão de direção, arraste longo, cabeçalho e toque após rolar. O benchmark de captura sem iPad permanece com as dimensões anteriores.

## Reutilização da imagem • após f009cd8

O operador relatou 437 ms de quadro e 184 ms de JPEG, com as demais funções operacionais. Os 253 ms restantes incluem processamento fora da captura, transporte e cliente. Uma observação não permite estimar a distribuição nem isolar o Wi-Fi.

A nova versão mostra “Rolagem local” quando o recorte ainda tem margem para o próximo movimento. Ao aproximar-se da borda com conteúdo além da imagem, o cliente pede outra captura. Testar pequenos arrastes verticais e horizontais, tocar após deslocar, inverter o sentido e atualizar. O teste é específico da página sintética. Em páginas dinâmicas seria preciso sincronizar eventos de rolagem e invalidar a imagem quando o conteúdo mudar.

Após aquecer, registrar pelo menos cinco quadros. Servidor mede do início da leitura do corpo no gateway até a chegada do JPEG completo ao gateway e já inclui JPEG. Tela mede da chegada do XHR ao término do desenho em Canvas, sem medir a pintura física. Quadro menos Servidor menos Tela aproxima o tempo restante de transporte e agendamento. Não somar JPEG novamente.

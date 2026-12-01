# Design — Beleza Delivery

**Visual world:** Papel e Tinta  
**Modo:** Operate  
**Audience:** Pessoa com dificuldade de mobilidade e/ou baixa visão que busca e agenda serviços de beleza a domicílio  
**Primary action:** Encontrar profissional próximo e agendar atendimento  
**Brand:** Beleza a Domicílio  

## Direction contract

**THESIS:** Um aplicativo de agendamento que parece papel e tinta — calmo, organizado e fácil de ler — onde o cuidado visual traduz o cuidado do atendimento a domicílio. Recusa o visual de app de delivery genérico (cores neon, ícones cheios, cards de preço) e evita o clínico (branco puro, cinza frio, sans-serif agressivo).

**OWN-WORLD:**  
- Fundo: papel creme `#F7F3EF`  
- Ação primária: terracota `#C96F56`  
- Secundário/natureza: verde-sálvia `#8F9E82`  
- Texto: marrom escuro `#4E342E`  
- Texto de apoio: cinza quente `#7A6A60`  
- Bordas: verde-sálvia suave `#A8BFA1`  
- Formas: cantos médios 12dp, sombras suaves (blur 12, opacidade 6%) criando efeito de papel sobre papel  
- Tipo: serif leve para títulos (exibição), san-serif para corpo; espaçamento de linha generoso (1.6)  
- Alvos de toque: 48dp, contraste AA  

**STORY:** O visitante abre o app e vê imediatamente profissionais próximos, com nome, serviço, distância e preço claro. Não há sobrecarga visual: cada item tem uma foto, um nome, um preço e um botão de ação. O fluxo de agendamento é linear: escolher serviço, escolher horário, confirmar valores, solicitar. O profissional confirma ou recusa dentro do prazo; o cliente só vê o endereço completo após o aceite.

**FIRST VIEWPORT:**  
- Cabeçalho: "Buscar" + perfil do usuário (à direita)  
- Saudaçāo: "Olá, [Nome]"  
- Aviso de endereço (se não cadastrado)  
- Filtro de chips por tipo de serviço  
- Lista de profissionais: foto, nome, distância, preço inicial, avaliação, botão "Ver horários"  
- Cada item é um card de papel sobre fundo creme, com sombra sutil  

**FORM:** Escolhida a Opção B (Papel e Tinta). Não houve roll de concept-seed porque a direção foi definida pelo usuário (verde-sálvia + terracota, visual editorial, elegante e natural). `seed: none (pinned)`.

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

---

## Especificação visual

### Cores
| Uso | Cor | Hex |
|-----|-----|-----|
| Fundo principal | Papel creme | `#F7F3EF` |
| Superfície de card | Branco | `#FFFFFF` |
| Ação primária | Terracota | `#C96F56` |
| Ação secundária / natureza | Verde-sálvia | `#8F9E82` |
| Borda de controle | Verde-sálvia suave | `#A8BFA1` |
| Texto principal | Marrom escuro | `#4E342E` |
| Texto de apoio | Cinza quente | `#7A6A60` |
| Texto sobre primária | Branco | `#FFFFFF` |
| Sucesso | Verde escuro | `#166534` |
| Perigo | Terracota escura | `#9F1239` |

### Tipografia
| Uso | Família | Tamanho | Linha | Peso | Cor |
|-----|---------|---------|-------|------|-----|
| Display | Serif leve | 30 | 38 | 800 | `#4E342E` |
| Title | Serif leve | 24 | 32 | 800 | `#4E342E` |
| Subtitle | Serif leve | 19 | 26 | 700 | `#4E342E` |
| Body | San-serif | 16 | 26 | 400 | `#4E342E` |
| BodyStrong | San-serif | 16 | 24 | 700 | `#4E342E` |
| Label | San-serif | 15 | 21 | 700 | `#7A6A60` |
| Caption | San-serif | 14 | 20 | 400 | `#7A6A60` |
| Button | San-serif | 16 | 22 | 700 | `#FFFFFF` |

### Formas e sombra
- Raio de canto: 12dp (padrão), 24dp (pill)
- Sombra de card: offset (0, 6), blur 16, opacidade 6%, cor preta
- Sombra flutuante: offset (0, 6), blur 16, opacidade 18%, cor preta

### Toque e acessibilidade
- Alvo mínimo: 48dp
- Contraste: texto sobre fundo ≥ 4.5:1; borda de controle ≥ 3:1
- Fontes: `allowFontScaling` e `maxFontSizeMultiplier={1.6}` mantidos

---

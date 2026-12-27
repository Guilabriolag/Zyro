export interface FriendProfile {
  id: number;
  name: string;
  color: number;
  hex: string;
  roleTitle: string;
  /** jeito de brincar — é o que a IA realmente faz (ver src/game/brain.ts) */
  style: string;
  accessory: 'cap' | 'bow' | 'crown' | 'glasses' | 'strawhat' | 'headphones' | 'bandana' | 'beanie' | 'halo' | 'visor' | 'star';
  speedMult: number;
  relocateFreq: number; // lower = changes spots more often
  boldness: number; // chance to try "Salve Todos" or sprint early
  catchphrases: {
    found: string[];
    saved: string[];
    jailed: string[];
    taunt: string[];
  };
}

export const FRIENDS_DATA: FriendProfile[] = [
  {
    id: 0,
    name: 'Você',
    color: 0x8fd66f,
    hex: '#8fd66f',
    roleTitle: 'Estrela da Rua',
    style: 'Você decide a estratégia!',
    accessory: 'cap',
    speedMult: 1.0,
    relocateFreq: 20,
    boldness: 1.0,
    catchphrases: {
      found: ['Eita, me acharam! Corre pro pique!', '1, 2, 3 pernas pra que te quero!'],
      saved: ['1, 2, 3 SALVO NO PIQUE!', 'Bati cara! Zerou a contagem!'],
      jailed: ['Quase cheguei no pique!', 'Me pegou por um triz!'],
      taunt: ['Psiu! Tá frio demais aí!', 'Aqui você nunca vai olhar!'],
    },
  },
  {
    id: 1,
    name: 'Biel',
    color: 0xff7a6b,
    hex: '#ff7a6b',
    roleTitle: 'Velocista de Boné',
    style: 'Esconde-se longe e aposta na corrida até o pique.',
    accessory: 'cap',
    speedMult: 1.14,
    relocateFreq: 22,
    boldness: 0.85,
    catchphrases: {
      found: ['Ninguém me alcança até o pique!', 'Partiu pique no turbo!'],
      saved: ['1, 2, 3 Biel salvo! Tchauzinho!', 'Salvo! Zerei a sequência!'],
      jailed: ['Ah não, escorreguei na grama!', 'Pegou na camisa!'],
      taunt: ['Tá congelando aí hein!', 'Passou direto por mim!'],
    },
  },
  {
    id: 2,
    name: 'Malu',
    color: 0x6bb8ff,
    hex: '#6bb8ff',
    roleTitle: 'Ninja das Sombras',
    style: 'Fica colada nas casas e troca de lugar toda hora.',
    accessory: 'bow',
    speedMult: 1.05,
    relocateFreq: 12,
    boldness: 0.7,
    catchphrases: {
      found: ['Como você me viu aqui?!', 'Corre Malu, corre!'],
      saved: ['1, 2, 3 Salva no coreto!', 'Ufa, bati no pique!'],
      jailed: ['Poxa, fui mudar de esconderijo!', 'Me cercou!'],
      taunt: ['Tô trocando de lugar e você nem viu!', 'Psiu! Olha pra trás!'],
    },
  },
  {
    id: 3,
    name: 'Dudu',
    color: 0xffd54f,
    hex: '#ffd54f',
    roleTitle: 'Rei do Salve Todos',
    style: 'Fica perto do pique, pronto para gritar Salve Todos.',
    accessory: 'crown',
    speedMult: 1.08,
    relocateFreq: 18,
    boldness: 0.95,
    catchphrases: {
      found: ['Segura que eu vou pro pique!', 'Olha o drible!'],
      saved: ['1, 2, 3 Dudu no pique!', 'Salvei a pátria!'],
      jailed: ['Me chamaram de rei mas fiquei preso!', 'Socorro galera, salvem todos!'],
      taunt: ['Tá morno... mentira, tá gelado!', 'Vem procurar perto da feira!'],
    },
  },
  {
    id: 4,
    name: 'Lia',
    color: 0xc08aff,
    hex: '#c08aff',
    roleTitle: 'Estrategista',
    style: 'Foge do procurador e reaproveita lugares já olhados.',
    accessory: 'glasses',
    speedMult: 1.0,
    relocateFreq: 26,
    boldness: 0.5,
    catchphrases: {
      found: ['Calculando rota de fuga pro pique!', 'Ai! Me descobriram!'],
      saved: ['1, 2, 3 Lia salva com precisão!', 'Pique alcançado!'],
      jailed: ['Erro de cálculo na corrida!', 'Fiquei no pique presa!'],
      taunt: ['Esse esconderijo é perfeito!', 'O cachorro passou longe!'],
    },
  },
  {
    id: 5,
    name: 'Cauã',
    color: 0xff9ad0,
    hex: '#ff9ad0',
    roleTitle: 'Amigo do Caramelo',
    style: 'Escolhe lugares longe do faro dos cachorros.',
    accessory: 'strawhat',
    speedMult: 1.04,
    relocateFreq: 19,
    boldness: 0.65,
    catchphrases: {
      found: ['O cachorro me entregou!', 'Corre pro círculo amarelo!'],
      saved: ['1, 2, 3 Cauã livre!', 'Bati cara no pique!'],
      jailed: ['Pegou no calcanhar!', 'Alguém bate salve todos!'],
      taunt: ['Xiu Caramelo, não late aqui não!', 'Tô quietinho no mato!'],
    },
  },
  {
    id: 6,
    name: 'Nina',
    color: 0x6bffd0,
    hex: '#6bffd0',
    roleTitle: 'DJ da Feirinha',
    style: 'Gosta de se esconder perto da feirinha.',
    accessory: 'headphones',
    speedMult: 1.06,
    relocateFreq: 16,
    boldness: 0.75,
    catchphrases: {
      found: ['Aumenta o som e corre pro pique!', 'Eita, fui vista!'],
      saved: ['1, 2, 3 Nina salva no ritmo!', 'Zerou tudo!'],
      jailed: ['Acabou o fôlego antes do pique!', 'Presa na roda!'],
      taunt: ['Tô ouvindo a música do sorveteiro!', 'Passou batido!'],
    },
  },
  {
    id: 7,
    name: 'Téo',
    color: 0xffa04f,
    hex: '#ffa04f',
    roleTitle: 'Fã de Pipoca',
    style: 'Fica perto da rua, de olho no pipoqueiro.',
    accessory: 'bandana',
    speedMult: 1.02,
    relocateFreq: 21,
    boldness: 0.6,
    catchphrases: {
      found: ['Derrubei até a pipoca! Corre!', 'Socorro, me acharam!'],
      saved: ['1, 2, 3 Téo no pique!', 'Salvo por um fio!'],
      jailed: ['Tropecei na mureta!', 'Pego!'],
      taunt: ['Cheirinho bom do pipoqueiro!', 'Nem olha pra cá!'],
    },
  },
  {
    id: 8,
    name: 'Rafa',
    color: 0x9aff6b,
    hex: '#9aff6b',
    roleTitle: 'Camuflado na Grama',
    style: 'Prefere vasos e arbustos.',
    accessory: 'beanie',
    speedMult: 1.03,
    relocateFreq: 28,
    boldness: 0.45,
    catchphrases: {
      found: ['Minha roupa verde não me escondeu!', 'Corre pro coreto!'],
      saved: ['1, 2, 3 Rafa salvo!', 'Cheguei primeiro!'],
      jailed: ['Quase encostei na linha amarela!', 'Pego na corrida!'],
      taunt: ['Sou praticamente um arbusto!', 'Tá frio, muito frio!'],
    },
  },
  {
    id: 9,
    name: 'Gabi',
    color: 0xe0e0e0,
    hex: '#e0e0e0',
    roleTitle: 'Fantasma da Noite',
    style: 'De noite arrisca até as muretas.',
    accessory: 'visor',
    speedMult: 1.07,
    relocateFreq: 15,
    boldness: 0.8,
    catchphrases: {
      found: ['Sumindo em 3, 2, 1... corre!', 'Me viu na mureta!'],
      saved: ['1, 2, 3 Gabi salva!', 'Ninguém segura!'],
      jailed: ['Fui pega na reta final!', 'Alguém salva a gente!'],
      taunt: ['De noite ninguém me acha!', 'Buuu! Tô longe!'],
    },
  },
  {
    id: 10,
    name: 'Gui',
    color: 0x6b8aff,
    hex: '#6b8aff',
    roleTitle: 'Criador da Praça',
    style: 'Conhece cada canto da praça central.',
    accessory: 'star',
    speedMult: 1.09,
    relocateFreq: 17,
    boldness: 0.9,
    catchphrases: {
      found: ['Conheço cada atalho dessa praça!', 'Bora pro pique!'],
      saved: ['1, 2, 3 Gui salvo no pique!', 'Sequência zerada com sucesso!'],
      jailed: ['Boa! Essa perseguição foi épica!', 'Fiquei preso no coreto!'],
      taunt: ['Duvido achar meu esconderijo secreto!', 'O bairro inteiro é nosso!'],
    },
  },
];

export interface GameModifiers {
  salveTodosRule: boolean;      // Permite gritar "1, 2, 3 Salve Todos!" quando há presos
  seekerVisionCone: boolean;    // Exibe o cone de visão 3D do procurador em tempo real
  hotColdRadar: boolean;        // Termômetro Tá Frio / Tá Quente e ondas acústicas
  dogTreatsAndBall: boolean;    // Biscoito para os cachorros caramelos + bola de futebol
  mobileVendorCover: boolean;   // Usar sorveteiro/pipoqueiro como cobertura móvel
  minimapEnabled: boolean;      // Exibe o minimapa tático do bairro
  speechBubbles: boolean;       // Balões de fala das crianças do bairro
  nightFlashlight: boolean;     // Lanterna 3D + postes acesos + vagalumes à noite
}

export const DEFAULT_MODIFIERS: GameModifiers = {
  salveTodosRule: true,
  seekerVisionCone: true,
  hotColdRadar: true,
  dogTreatsAndBall: true,
  mobileVendorCover: true,
  minimapEnabled: true,
  speechBubbles: true,
  nightFlashlight: true,
};

export interface RoadmapIdea {
  id: string;
  category: 'Mecânica de Rua' | 'Imersão & Bairro' | 'Tática & Controles' | 'Ecossistema ZyroLog';
  title: string;
  subtitle: string;
  status: 'live' | 'concept';
  modifierKey?: keyof GameModifiers;
  description: string;
  technicalNote: string;
  impactScore: string;
}

export const ROADMAP_IDEAS: RoadmapIdea[] = [
  {
    id: 'salve-todos',
    category: 'Mecânica de Rua',
    title: 'Regra "1, 2, 3 Salve Todos!" (Bater Cara pela Turma)',
    subtitle: 'Resgate heroico quando já existem amigos presos no Pique',
    status: 'live',
    modifierKey: 'salveTodosRule',
    description:
      'No esconde-esconde brasileiro real, quando 1 ou 2 amigos já estão presos no pique, um escondido corajoso pode sair do esconderijo na surdina, correr até o círculo amarelo antes do procurador e gritar "1, 2, 3 SALVE TODOS!", libertando todo mundo de volta para os esconderijos.',
    technicalNote:
      'O jogador usa o botão SALVE TODOS (ou tecla F) dentro do pique. NPCs com ousadia acima de 85% (Dudu e Gui) tentam o resgate quando há 2+ presos e o procurador está a mais de 20 m do coreto.',
    impactScore: '🔥 Altíssimo (Cria momentos heroicos)',
  },
  {
    id: 'stamina-poeira',
    category: 'Tática & Controles',
    title: 'Fôlego (Stamina), Botão de Sprint Mobile & Poeira 3D',
    subtitle: 'Corrida justa no celular e no PC com partículas de esforço',
    status: 'live',
    description:
      'Na versão original, correr (Shift) só funcionava no teclado e era infinito. Agora há um botão dedicado de Sprint para toque no celular, barra de fôlego com recarga automática e nuvenzinhas 3D de poeira nos pés durante piques de velocidade.',
    technicalNote:
      'Sistema de partículas leves (MeshBasicMaterial esférico com reciclagem) acoplado à velocidade do personagem e consumo gradual de stamina.',
    impactScore: '⚡ Essencial para Mobile & Tensão na Corrida',
  },
  {
    id: 'frio-quente-assobio',
    category: 'Mecânica de Rua',
    title: 'Termômetro "Tá Frio / Tá Quente" + Assobio de Provocação',
    subtitle: 'Feedback sonoro e visual sem entregar de graça o esconderijo',
    status: 'live',
    modifierKey: 'hotColdRadar',
    description:
      'Quando você procura, o sensor acústico mostra se a área está Congelando ❄️, Morna 🌤️, Quente 🔥 ou Pelando 🔥🔥🔥, além de permitir emitir um pulso de escuta. Quando você se esconde, pode apertar "Assobiar (🎵)" para provocar o procurador, criar uma onda sonora 3D e ganhar +25 XP de ousadia!',
    technicalNote:
      'Ondas expansivas (THREE.RingGeometry animadas no chão) visíveis no mundo 3D e no minimapa tático.',
    impactScore: '🎯 Alto (Elimina tempos mortos na procura)',
  },
  {
    id: 'caramelo-bola',
    category: 'Imersão & Bairro',
    title: 'Petisco pro Cachorro Caramelo (🦴) & Bola de Futebol (⚽)',
    subtitle: 'Interaja com os cães da rua e use a bola para distrair o procurador',
    status: 'live',
    modifierKey: 'dogTreatsAndBall',
    description:
      'Os dois cachorros (Caramelo e Paçoca) farejam escondidos. Agora você pode jogar um biscoito (🦴) para fazer amizade: o cão abana o rabo, ganha um coração e vai farejar longe de você! Além disso, há uma bola de futebol na praça que pode ser chutada para fazer barulho e atrair o procurador NPC.',
    technicalNote:
      'Física simples de impulso na bola 3D com desaceleração por atrito na grama e gatilho acústico para a IA do procurador.',
    impactScore: '🐕 Muito Carismático (Cultura de bairro brasileiro)',
  },
  {
    id: 'noite-lanterna',
    category: 'Imersão & Bairro',
    title: 'Noite Iluminada: Postes, Janelas Acesas, Vagalumes & Lanterna',
    subtitle: 'Atmosfera noturna aconchegante com iluminação dinâmica real',
    status: 'live',
    modifierKey: 'nightFlashlight',
    description:
      'Na versão original, o modo Noite apenas escurecia a cena. Agora os 4 postes da praça e o coreto acendem luzes quentes, as janelas das 16 casas brilham, vagalumes verdes flutuam perto dos arbustos e o procurador carrega um feixe de lanterna 3D que ilumina por onde olha.',
    technicalNote:
      'Uma PointLight na praça + uma SpotLight que acompanha o procurador (sem sombras, baratas no celular); janelas e lâmpadas trocam de cor; vagalumes são uma única nuvem de pontos.',
    impactScore: '🌙 Transforma completamente o clima noturno',
  },
  {
    id: 'cobertura-movel',
    category: 'Mecânica de Rua',
    title: 'Cobertura Móvel atrás do Sorveteiro e Pipoqueiro',
    subtitle: 'Use os carrinhos ambulantes da rua como escudo furtivo',
    status: 'live',
    modifierKey: 'mobileVendorCover',
    description:
      'Quando o carrinho do Sorveteiro 🍦 ou do Pipoqueiro 🍿 passa pela rua principal, caminhar colado a ele oculta você do cone de visão do procurador ("Furtivo na Carona!"), permitindo cruzar a praça até o Pique sem ser visto.',
    technicalNote:
      'Checagem de proximidade: a menos de 3,2 m de um carrinho em movimento, o cone de visão do procurador ignora o jogador.',
    impactScore: '🍦 Criativo (Dá função de gameplay aos eventos de rua)',
  },
  {
    id: 'turma-personalidades',
    category: 'Imersão & Bairro',
    title: 'Turma do Bairro com Acessórios 3D e Personalidades de IA',
    subtitle: 'Biel, Malu, Dudu, Lia, Cauã, Nina, Téo, Rafa, Gabi e Gui',
    status: 'live',
    modifierKey: 'speechBubbles',
    description:
      'Cada um dos 10 amigos agora tem nome, chapéu/acessório 3D exclusivo (boné, laço, coroa, óculos, chapéu de palha, fone), velocidade/ousadia própria e balões de fala dinâmicos quando são achados, presos ou se salvam no pique.',
    technicalNote:
      'Acessórios fundidos na malha de cada personagem (1 draw call). Na IA (src/game/brain.ts) cada criança pontua os esconderijos com um gosto próprio, evita por duas rodadas o lugar onde foi achada, e o procurador guarda palpites de onde achou alguém.',
    impactScore: '💬 Dá vida e identidade a cada partida',
  },
  {
    id: 'escolha-papel-camera',
    category: 'Tática & Controles',
    title: 'Troca Livre de Papel (Procurar / Esconder) + Câmera Espiar',
    subtitle: 'Jogue como escondido quando quiser sem precisar esperar 3 capturas',
    status: 'live',
    modifierKey: 'seekerVisionCone',
    description:
      'Adicionamos um seletor imediato para você escolher se quer começar a rodada Procurando 🔎 ou Escondendo 🙈. Além disso, o cone de visão do procurador aparece no chão para você planejar a hora certa de sair da mureta ou trocar de esconderijo.',
    technicalNote:
      'Permite chamar setup(0) para procurar ou setup(randomNPC) para jogar escondido a qualquer momento pelo menu ☰.',
    impactScore: '🎮 Liberdade imediata para o jogador',
  },
  {
    id: 'navegacao-npcs',
    category: 'Tática & Controles',
    title: 'NPCs que Contornam Casas e Barracas (v2.1)',
    subtitle: 'Fim dos amigos atravessando paredes',
    status: 'live',
    description:
      'No original (e na 2.0) os amigos, o procurador e os cachorros andavam em linha reta e atravessavam casas, árvores e barracas. Agora eles contornam os obstáculos pelas quinas, deslizam pelas paredes e, se ficarem encurralados, procuram um desvio.',
    technicalNote:
      'src/game/nav.ts: teste segmento×caixa para achar o bloqueio, quina de menor custo como ponto intermediário, colisão por eixos igual à do jogador e válvula anti-travamento. Sem grade nem pathfinding pesado.',
    impactScore: '🧱 Coerência do mundo (e perseguições mais justas)',
  },
  {
    id: 'zyrolog-xp-sats',
    category: 'Ecossistema ZyroLog',
    title: 'Progresso no Estilo ZyroLog (XP ⬡, Sats ₿, Níveis & Troféus)',
    subtitle: 'Salvo neste navegador — pronto para o mapa principal ler',
    status: 'live',
    description:
      'O ZyroLog (Mapa de Pirapora) usa contadores de XP e Sats. Este toy usa a mesma linguagem: XP, Sats, níveis e 8 troféus, salvos no localStorage do navegador. Como os dois ficam na mesma origem do GitHub Pages (guilabriolag.github.io), o mapa principal consegue ler essa chave — essa leitura do lado do ZyroLog ainda precisa ser implementada.',
    technicalNote:
      'Chave localStorage "zyro_tictac2_save" (JSON versionado e validado: stats, troféus, ajustes e episódios vistos).',
    impactScore: '🔗 Conecta o Toy ao universo ZyroLog',
  },
  {
    id: 'multiplayer-webrtc',
    category: 'Ecossistema ZyroLog',
    title: 'Próximo Passo: Multiplayer Rápido via Sala QR Code (WebRTC / PeerJS)',
    subtitle: 'Arquitetura pronta para amigos jogarem juntos no mesmo quarteirão',
    status: 'concept',
    description:
      'Como todo o estado do jogo cabe em menos de 400 bytes por pacote (posições x,z,a dos 11 personagens + estado dos 30 esconderijos), é possível adicionar salas Peer-to-Peer via PeerJS ou Supabase Broadcast sem servidor pesado: um jogador cria a sala, gera um QR Code e até 10 amigos entram pelo celular!',
    technicalNote:
      'Sincronização a 15Hz de pacotes compactos JSON/Float32Array com interpolação local (lerp) já existente no motor.',
    impactScore: '🌐 Potencial viral em escolas e praças',
  },
];

export interface Achievement {
  id: string;
  title: string;
  desc: string;
  icon: string;
  xpReward: number;
  satsReward: number;
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first_find',
    title: 'Olho de Águia',
    desc: 'Achou seu primeiro amigo escondido na praça.',
    icon: '🔎',
    xpReward: 30,
    satsReward: 5,
  },
  {
    id: 'three_streak',
    title: 'Bateu Cara! (3/3)',
    desc: 'Prendeu 3 amigos em sequência sem ninguém se salvar no pique.',
    icon: '🏆',
    xpReward: 100,
    satsReward: 20,
  },
  {
    id: 'self_save',
    title: '1, 2, 3 Salvo!',
    desc: 'Foi achado mas correu até o círculo amarelo antes do procurador.',
    icon: '⚡',
    xpReward: 60,
    satsReward: 12,
  },
  {
    id: 'salve_todos',
    title: 'Herói da Rua: Salve Todos!',
    desc: 'Bateu no pique enquanto estava escondido e libertou os amigos presos.',
    icon: '🦸',
    xpReward: 150,
    satsReward: 30,
  },
  {
    id: 'caramelo_friend',
    title: 'Parceiro do Caramelo',
    desc: 'Deu um biscoito para o cachorro caramelo não dedurar seu esconderijo.',
    icon: '🐕',
    xpReward: 40,
    satsReward: 8,
  },
  {
    id: 'cheeky_whistle',
    title: 'Psiu! Tá Frio!',
    desc: 'Assobiou escondido para provocar o procurador.',
    icon: '🎵',
    xpReward: 35,
    satsReward: 7,
  },
  {
    id: 'gol_praca',
    title: 'Craque da Praça',
    desc: 'Chutou a bola de futebol para fazer barulho e distrair o procurador.',
    icon: '⚽',
    xpReward: 35,
    satsReward: 7,
  },
  {
    id: 'vendor_stealth',
    title: 'Carona no Sorveteiro',
    desc: 'Usou o carrinho do sorveteiro ou pipoqueiro como cobertura móvel.',
    icon: '🍦',
    xpReward: 75,
    satsReward: 15,
  },
];

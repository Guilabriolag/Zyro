export type NpcArchetype =
  | 'velocista'
  | 'sombra'
  | 'heroi'
  | 'estrategista'
  | 'parceiro'
  | 'provocador'
  | 'camuflado';

export interface FriendProfile {
  id: number;
  name: string;
  color: number;
  hex: string;
  roleTitle: string;
  archetype: NpcArchetype;
  strategyNote: string;
  accessory:
    | 'cap'
    | 'bow'
    | 'crown'
    | 'glasses'
    | 'strawhat'
    | 'headphones'
    | 'bandana'
    | 'beanie'
    | 'halo'
    | 'visor'
    | 'star';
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
    archetype: 'heroi',
    strategyNote: 'Controlado por você — lidera a brincadeira na praça.',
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
    archetype: 'velocista',
    strategyNote: 'Escolhe rotas abertas perto das ruas para disparar pro Pique se for visto.',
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
    archetype: 'sombra',
    strategyNote: 'Prefere esconderijos fechados entre as casas e muda discretamente de lugar.',
    accessory: 'bow',
    speedMult: 1.05,
    relocateFreq: 13,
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
    archetype: 'heroi',
    strategyNote: 'Fica de olho no coreto e coordena resgates heroicos quando há amigos presos.',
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
    archetype: 'estrategista',
    strategyNote: 'Evita muretas parciais, lembra lugares queimados e foge pro quadrante oposto.',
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
    archetype: 'parceiro',
    strategyNote: 'Mantém distância estratégica dos cachorros farejadores e adora a praça.',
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
    archetype: 'provocador',
    strategyNote: 'Curte ficar perto da feirinha e solta provocações quando o procurador se afasta.',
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
    archetype: 'provocador',
    strategyNote: 'Fica rondando a rua principal esperando o pipoqueiro e o sorveteiro passarem.',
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
    archetype: 'camuflado',
    strategyNote: 'Tem paciência de ferro: escolhe arbustos e vasos e quase nunca sai do lugar.',
    accessory: 'beanie',
    speedMult: 1.03,
    relocateFreq: 30,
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
    archetype: 'camuflado',
    strategyNote: 'Adora esconderijos distantes e brilha nos turnos de tardezinha e noite.',
    accessory: 'visor',
    speedMult: 1.07,
    relocateFreq: 16,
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
    archetype: 'heroi',
    strategyNote: 'Conhece todos os cantos do bairro, evita locais queimados e arrisca resgates.',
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

export const LEVEL_TITLES = [
  'Novato da Calçada',
  'Olheiro do Coreto',
  'Corredor do Pique',
  'Mestre da Mureta',
  'Herói do Salve Todos',
  'Lenda do Bairro',
] as const;

export interface NeighborhoodChallenge {
  id: 'feed_dog' | 'kick_ball' | 'whistle_taunt' | 'vendor_cover' | 'find_friend' | 'salve_todos';
  title: string;
  icon: string;
  xpReward: number;
  satsReward: number;
  roleFilter: 'any' | 'hider' | 'seeker';
}

export const NEIGHBORHOOD_CHALLENGES: NeighborhoodChallenge[] = [
  {
    id: 'feed_dog',
    title: 'Dê um biscoito pro Caramelo ou Paçoca',
    icon: '🦴',
    xpReward: 40,
    satsReward: 8,
    roleFilter: 'any',
  },
  {
    id: 'kick_ball',
    title: 'Dê um chutão na bola da praça',
    icon: '⚽',
    xpReward: 35,
    satsReward: 7,
    roleFilter: 'any',
  },
  {
    id: 'whistle_taunt',
    title: 'Assobie escondido para provocar o procurador',
    icon: '🎵',
    xpReward: 45,
    satsReward: 9,
    roleFilter: 'hider',
  },
  {
    id: 'vendor_cover',
    title: 'Use um vendedor de rua como cobertura móvel',
    icon: '🍦',
    xpReward: 60,
    satsReward: 12,
    roleFilter: 'hider',
  },
  {
    id: 'find_friend',
    title: 'Ache um amigo escondido usando pistas ou radar',
    icon: '🔎',
    xpReward: 45,
    satsReward: 9,
    roleFilter: 'seeker',
  },
  {
    id: 'salve_todos',
    title: 'Grite "1, 2, 3 Salvo Todos!" no pique',
    icon: '🦸',
    xpReward: 80,
    satsReward: 16,
    roleFilter: 'hider',
  },
];

export interface GameModifiers {
  salveTodosRule: boolean;
  seekerVisionCone: boolean;
  hotColdRadar: boolean;
  dogTreatsAndBall: boolean;
  mobileVendorCover: boolean;
  minimapEnabled: boolean;
  speechBubbles: boolean;
  nightFlashlight: boolean;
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
    id: 'ia-v21',
    category: 'Imersão & Bairro',
    title: 'IA v2.1: Colisão Real, Memória de Esconderijos & 3 Camadas',
    subtitle: 'NPCs desviam de casas/coreto, evitam locais queimados e não se atrapalham nos resgates',
    status: 'live',
    description:
      'Os 10 amigos da praça agora usam navegação com desvio local de obstáculos (nunca mais atravessam casas), lembram esconderijos recém-descobertos entre rodadas, possuem 7 arquétipos táticos distintos e coordenam quem tenta o "Salve Todos" sem redundância.',
    technicalNote:
      'Módulos src/engine/navigation.ts (steering AABB + oclusão visual + evasão de câmera) e src/engine/npcBrain.ts (memória comportamental + percepção visual/acústica/contextual).',
    impactScore: '🧠 Eleva o jogo a um Microcosmo Social Interativo',
  },
  {
    id: 'salve-todos',
    category: 'Mecânica de Rua',
    title: 'Regra "1, 2, 3 Salvo Todos!" (Bater Cara pela Turma)',
    subtitle: 'Resgate heroico quando já existem amigos presos no Pique',
    status: 'live',
    modifierKey: 'salveTodosRule',
    description:
      'No esconde-esconde brasileiro real, quando 1 ou 2 amigos já estão presos no pique, um escondido corajoso pode sair do esconderijo na surdina, correr até o círculo amarelo antes do procurador e gritar "1, 2, 3 SALVO TODOS!", libertando todo mundo de volta para os esconderijos.',
    technicalNote:
      'Coordenado por trava única (activeRescuerId) para NPCs heróis como Dudu e Gui, além de botão dedicado e bússola direcional para o jogador.',
    impactScore: '🔥 Altíssimo (Cria momentos heroicos)',
  },
  {
    id: 'stamina-poeira',
    category: 'Tática & Controles',
    title: 'Fôlego (Stamina), Multi-Touch Mobile, Zoom 2 Dedos & Câmera Inteligente',
    subtitle: 'Corrida justa no celular e no PC com câmera que evita paredes e árvores translúcidas',
    status: 'live',
    description:
      'Joystick dedicado multi-touch, botão CORRER com barra de fôlego, partículas 3D de poeira em pool fixo, zoom por pinça e câmera que se aproxima suavemente para não atravessar casas nem deixar árvores tamparem seu personagem.',
    technicalNote:
      'Pool pré-alocado de partículas com descarte explícito em disposeTree() e opacidade dinâmica nas copas das árvores próximas à câmera.',
    impactScore: '⚡ Fluidez 60 FPS no Celular e PC',
  },
  {
    id: 'frio-quente-assobio',
    category: 'Mecânica de Rua',
    title: 'Termômetro "Tá Frio / Tá Quente" + Assobio de Provocação',
    subtitle: 'Feedback sonoro e visual sem entregar de graça o esconderijo',
    status: 'live',
    modifierKey: 'hotColdRadar',
    description:
      'Quando você procura, o sensor acústico mostra se a área está Congelando ❄️, Morna 🌤️, Quente 🔥 ou Pelando 🔥🔥🔥, além do pulso de escuta. Escondido, você pode apertar "Assobiar (🎵)" para provocar, criar uma onda sonora 3D e ganhar +25 XP!',
    technicalNote:
      'Ondas expansivas em pool reutilizável alimentam a camada de percepção acústica do cérebro dos NPCs.',
    impactScore: '🎯 Alto (Elimina tempos mortos na procura)',
  },
  {
    id: 'caramelo-bola',
    category: 'Imersão & Bairro',
    title: 'Petisco pro Cachorro Caramelo (🦴), Bola de Futebol (⚽) & Desafios do Bairro',
    subtitle: 'Atividades espontâneas que convivem com a brincadeira principal',
    status: 'live',
    modifierKey: 'dogTreatsAndBall',
    description:
      'Caramelo e Paçoca farejam escondidos, mas você pode dar um biscoito (🦴) para fazer amizade! A bola de futebol na praça pode ser chutada para distrair o procurador, e cada rodada oferece um mini-desafio opcional do bairro com XP e Sats extras.',
    technicalNote:
      'Impulso físico na bola gera evento acústico real que faz o procurador NPC investigar a região do barulho.',
    impactScore: '🐕 Muito Carismático (Cultura de bairro brasileiro)',
  },
  {
    id: 'noite-lanterna',
    category: 'Imersão & Bairro',
    title: 'Noite Iluminada: Estrelas, Postes, Janelas Acesas, Vagalumes & Lanterna',
    subtitle: 'Atmosfera noturna aconchegante com iluminação dinâmica leve',
    status: 'live',
    modifierKey: 'nightFlashlight',
    description:
      'No modo Noite, o céu acende estrelas, os 4 postes da praça e as janelas das 16 casas brilham, vagalumes flutuam perto dos arbustos e o procurador carrega um feixe de lanterna 3D que ilumina por onde olha.',
    technicalNote:
      'PointLight central + SpotLight no procurador sem shadow maps pesados, garantindo performance excelente em WebGL mobile.',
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
      'Checagem de proximidade dos veículos ambulantes integrada à camada visual da percepção dos NPCs.',
    impactScore: '🍦 Criativo (Dá função de gameplay aos eventos de rua)',
  },
  {
    id: 'zyrolog-xp-sats',
    category: 'Ecossistema ZyroLog',
    title: 'Progressão Blindada v2.1: 6 Níveis, ⬡ XP, ₿ Sats & Troféus',
    subtitle: 'Save versionado (zyro_tictac2_save) com migração e cálculo de nível O(1)',
    status: 'live',
    description:
      'Sistema de progressão com 6 títulos do bairro, 8 troféus, registro de episódios de tutorial concluídos e proteção contra saves corrompidos ou valores manipulados no LocalStorage.',
    technicalNote:
      'Fórmula fechada O(1) em levelForXp() com teto seguro MAX_XP e migração transparente da chave legada.',
    impactScore: '🔗 Pronto para conectar ao mapa principal ZyroLog',
  },
  {
    id: 'multiplayer-webrtc',
    category: 'Ecossistema ZyroLog',
    title: 'Próxima Expansão: Multiplayer Rápido via Sala QR Code (WebRTC / PeerJS)',
    subtitle: 'Arquitetura pronta para amigos jogarem juntos no mesmo quarteirão',
    status: 'concept',
    description:
      'Como todo o estado do jogo cabe em menos de 400 bytes por pacote (posições x,z,a dos 11 personagens + estado dos 30 esconderijos), é possível adicionar salas Peer-to-Peer via PeerJS ou Supabase Broadcast sem servidor pesado.',
    technicalNote:
      'Sincronização a 15Hz de pacotes compactos JSON/Float32Array com interpolação local já suportada pelo motor.',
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

import React, { useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  Sliders,
  Play,
  Lightbulb,
  Code2,
  X,
  Zap,
  Moon,
  IceCream,
  Dog,
  Users,
  Radio,
  Download,
} from 'lucide-react';
import { GameModifiers, ROADMAP_IDEAS } from '../data/gameIdeas';
import { downloadStandaloneHtml } from '../utils/exportStandaloneHtml';

interface IdeasLabModalProps {
  isOpen: boolean;
  onClose: () => void;
  modifiers: GameModifiers;
  onToggleModifier: (key: keyof GameModifiers) => void;
  onTriggerDemoAction: (action: 'spawn_vendor' | 'night_mode' | 'test_salve_todos' | 'play_hider' | 'play_seeker') => void;
}

export const IdeasLabModal: React.FC<IdeasLabModalProps> = ({
  isOpen,
  onClose,
  modifiers,
  onToggleModifier,
  onTriggerDemoAction,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'roadmap' | 'sandbox'>('overview');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [exportStatus, setExportStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [exporting, setExporting] = useState(false);

  if (!isOpen) return null;

  const handleDownloadHtml = async () => {
    setExporting(true);
    const result = await downloadStandaloneHtml();
    setExportStatus(result);
    setExporting(false);
  };

  const categories = ['Todas', 'Mecânica de Rua', 'Imersão & Bairro', 'Tática & Controles', 'Ecossistema ZyroLog'];
  const filteredIdeas =
    selectedCategory === 'Todas'
      ? ROADMAP_IDEAS
      : ROADMAP_IDEAS.filter((item) => item.category === selectedCategory);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060b06]/85 backdrop-blur-md p-3 sm:p-6 pointer-events-auto">
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl bg-[#0d180f]/95 border border-[#c8f0be]/25 shadow-2xl overflow-hidden text-[#f0f7ea]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#c8f0be]/15 bg-[#122114]/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#8fd66f]/20 border border-[#8fd66f]/40 flex items-center justify-center text-[#8fd66f]">
              <Lightbulb className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#8fd66f]">
                  Zyro Lab · Diagnóstico & Evolução
                </span>
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-[#f0b958]/20 text-[#f0b958] border border-[#f0b958]/30">
                  Tic-Tac 2.1 · Consolidado
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold font-display tracking-tight">
                O que dá para fazer com o Esconde-Esconde do Bairro?
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-[#a9bda5] hover:text-white transition"
            title="Fechar painel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2 px-5 pt-3 pb-2 border-b border-[#c8f0be]/10 bg-[#0d180f] overflow-x-auto">
          <button
            onClick={() => setActiveTab('overview')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition whitespace-nowrap ${
              activeTab === 'overview'
                ? 'bg-[#8fd66f] text-[#0a1a08] shadow-md'
                : 'bg-white/5 text-[#a9bda5] hover:bg-white/10 hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            Visão Geral & O Que Fizemos Aqui
          </button>
          <button
            onClick={() => setActiveTab('roadmap')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition whitespace-nowrap ${
              activeTab === 'roadmap'
                ? 'bg-[#8fd66f] text-[#0a1a08] shadow-md'
                : 'bg-white/5 text-[#a9bda5] hover:bg-white/10 hover:text-white'
            }`}
          >
            <Code2 className="w-4 h-4" />
            10 Ideias Implementadas + Arquitetura ({ROADMAP_IDEAS.length})
          </button>
          <button
            onClick={() => setActiveTab('sandbox')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition whitespace-nowrap ${
              activeTab === 'sandbox'
                ? 'bg-[#f0b958] text-[#0a1a08] shadow-md'
                : 'bg-white/5 text-[#a9bda5] hover:bg-white/10 hover:text-white'
            }`}
          >
            <Sliders className="w-4 h-4" />
            Sandbox & Testes Ao Vivo
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto custom-scroll p-5 space-y-5">
          {activeTab === 'overview' && (
            <div className="space-y-5">
              {/* Executive Summary */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#162919] to-[#0f1c11] border border-[#8fd66f]/30">
                <h3 className="text-base sm:text-lg font-bold text-[#8fd66f] mb-2 flex items-center gap-2">
                  <span>🎯</span> Por que a base original do <code className="text-[#f0b958]">esc-esc</code> é tão promissora?
                </h3>
                <p className="text-xs sm:text-sm text-[#d4e4cf] leading-relaxed">
                  O seu jogo original em <code className="text-[#8fd66f]">Zyro/toys/kids/esc-esc</code> tem uma joia rara de game design:
                  ele captura a <strong>regra autêntica de rua brasileira</strong> (onde ser achado não encerra a rodada — inicia uma corrida de tensão até o Pique para se salvar ou zerar a sequência de 3!), tudo em Three.js puro, leve, sem texturas pesadas e com um sistema de tutorial cinematográfico rodando na própria engine.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                  <div className="p-3 rounded-xl bg-black/30 border border-white/10">
                    <div className="text-xs font-bold text-[#f0b958] mb-1">1. Mais Agência Escondido</div>
                    <p className="text-xs text-[#a9bda5]">
                      No original, quando você se esconde, fica apenas esperando. Adicionamos <strong>Assobio de Provocação</strong>, <strong>Biscoito pro Cachorro</strong>, <strong>Chutar Bola</strong> e o resgate heroico <strong>"1, 2, 3 Salve Todos!"</strong>.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-black/30 border border-white/10">
                    <div className="text-xs font-bold text-[#8fd66f] mb-1">2. Feedback Tático na Procura</div>
                    <p className="text-xs text-[#a9bda5]">
                      Para evitar que o procurador fique perdido num mapa grande (130x130m), criamos o <strong>Termômetro Acústico (Frio/Quente)</strong>, ondas visuais de latido/assobio e o <strong>Minimapa da Praça</strong>.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-black/30 border border-white/10">
                    <div className="text-xs font-bold text-[#6bb8ff] mb-1">3. Conexão com o ZyroLog</div>
                    <p className="text-xs text-[#a9bda5]">
                      Conectamos o jogo ao sistema de <strong>⬡ XP e ₿ Sats do ZyroLog Pirapora</strong>, dando troféus da rua, personalidades para os 10 amigos e suporte completo a Sprint no celular.
                    </p>
                  </div>
                </div>
              </div>

              {/* Quick Demo Launchers */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#a9bda5] mb-3">
                  🚀 Clique para testar as novidades imediatamente no jogo 3D:
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <button
                    onClick={() => {
                      onTriggerDemoAction('play_hider');
                      onClose();
                    }}
                    className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/5 hover:bg-[#8fd66f]/15 border border-[#c8f0be]/20 hover:border-[#8fd66f] text-left transition group"
                  >
                    <div className="p-2.5 rounded-xl bg-[#8fd66f]/20 text-[#8fd66f] group-hover:scale-110 transition">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Jogar Escondendo Agora</div>
                      <div className="text-xs text-[#a9bda5] mt-0.5">
                        Comece direto se escondendo do Biel, assobie, dê petisco pro Caramelo e veja o cone de visão!
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      onTriggerDemoAction('test_salve_todos');
                      onClose();
                    }}
                    className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/5 hover:bg-[#f0b958]/15 border border-[#c8f0be]/20 hover:border-[#f0b958] text-left transition group"
                  >
                    <div className="p-2.5 rounded-xl bg-[#f0b958]/20 text-[#f0b958] group-hover:scale-110 transition">
                      <Zap className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Cenário "1, 2, 3 Salve Todos!"</div>
                      <div className="text-xs text-[#a9bda5] mt-0.5">
                        2 amigos já estão presos no pique! Saia do esconderijo e corra até o círculo amarelo para libertar todos.
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      onTriggerDemoAction('night_mode');
                      onClose();
                    }}
                    className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/5 hover:bg-[#6bb8ff]/15 border border-[#c8f0be]/20 hover:border-[#6bb8ff] text-left transition group"
                  >
                    <div className="p-2.5 rounded-xl bg-[#6bb8ff]/20 text-[#6bb8ff] group-hover:scale-110 transition">
                      <Moon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Noite Viva + Lanterna 3D</div>
                      <div className="text-xs text-[#a9bda5] mt-0.5">
                        Acende os postes da praça, as janelas das casas, vagalumes nos arbustos e a lanterna do procurador!
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      onTriggerDemoAction('spawn_vendor');
                      onClose();
                    }}
                    className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/5 hover:bg-[#ff9ad0]/15 border border-[#c8f0be]/20 hover:border-[#ff9ad0] text-left transition group"
                  >
                    <div className="p-2.5 rounded-xl bg-[#ff9ad0]/20 text-[#ff9ad0] group-hover:scale-110 transition">
                      <IceCream className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Chamar Sorveteiro / Pipoqueiro</div>
                      <div className="text-xs text-[#a9bda5] mt-0.5">
                        Faz passar um vendedor na rua agora mesmo — ande colado nele para usar como cobertura móvel!
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      onTriggerDemoAction('play_seeker');
                      onClose();
                    }}
                    className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/5 hover:bg-[#8fd66f]/15 border border-[#c8f0be]/20 hover:border-[#8fd66f] text-left transition group"
                  >
                    <div className="p-2.5 rounded-xl bg-[#8fd66f]/20 text-[#8fd66f] group-hover:scale-110 transition">
                      <Radio className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Procurar com Radar Acústico</div>
                      <div className="text-xs text-[#a9bda5] mt-0.5">
                        Use o botão de Escutar (Tá Frio / Tá Quente) e siga os latidos do Caramelo no minimapa!
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveTab('sandbox')}
                    className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-[#c8f0be]/20 text-left transition group"
                  >
                    <div className="p-2.5 rounded-xl bg-white/10 text-white group-hover:scale-110 transition">
                      <Dog className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Configurar Regras da Rua</div>
                      <div className="text-xs text-[#a9bda5] mt-0.5">
                        Ative ou desative cada modificador para comparar o modo clássico original com o modo 2.0.
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'roadmap' && (
            <div className="space-y-4">
              {/* Category Filter */}
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
                      selectedCategory === cat
                        ? 'bg-[#8fd66f] text-[#0a1a08]'
                        : 'bg-white/5 text-[#a9bda5] hover:bg-white/10'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredIdeas.map((idea) => {
                  const isModEnabled = idea.modifierKey ? modifiers[idea.modifierKey] : true;
                  return (
                    <div
                      key={idea.id}
                      className="p-4 rounded-2xl bg-[#132215]/90 border border-[#c8f0be]/15 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/10 text-[#a9bda5]">
                            {idea.category}
                          </span>
                          {idea.status === 'live' ? (
                            <span className="flex items-center gap-1 text-[11px] font-bold text-[#8fd66f] bg-[#8fd66f]/15 px-2.5 py-0.5 rounded-full border border-[#8fd66f]/30">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Jogável neste Protótipo
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold text-[#f0b958] bg-[#f0b958]/15 px-2.5 py-0.5 rounded-full border border-[#f0b958]/30">
                              Próxima Expansão
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-white leading-snug">{idea.title}</h3>
                        <p className="text-xs font-medium text-[#8fd66f] mt-0.5">{idea.subtitle}</p>
                        <p className="text-xs text-[#c7d8c3] mt-2 leading-relaxed">{idea.description}</p>
                      </div>

                      <div className="pt-2.5 border-t border-white/10 flex flex-col gap-2">
                        <div className="text-[11px] text-[#a9bda5] bg-black/30 p-2 rounded-lg font-mono-num">
                          <strong className="text-[#f0b958]">Como funciona:</strong> {idea.technicalNote}
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[#a9bda5]">{idea.impactScore}</span>
                          {idea.modifierKey && (
                            <button
                              onClick={() => onToggleModifier(idea.modifierKey!)}
                              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                                isModEnabled
                                  ? 'bg-[#8fd66f] text-[#0a1a08]'
                                  : 'bg-white/10 text-[#a9bda5]'
                              }`}
                            >
                              {isModEnabled ? '✓ Ativo no Jogo' : 'Desativado'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'sandbox' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#142416] border border-[#f0b958]/30">
                <h3 className="text-sm sm:text-base font-bold text-[#f0b958] mb-1">
                  ⚙️ Interruptores de Regras da Rua (Modificadores em Tempo Real)
                </h3>
                <p className="text-xs text-[#a9bda5]">
                  Ligue ou desligue qualquer mecânica abaixo. O motor 3D aplica a mudança na mesma hora sem reiniciar a partida!
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    {
                      key: 'salveTodosRule',
                      label: '🦸 Regra "1, 2, 3 Salvo Todos!"',
                      desc: 'Permite que um escondido corra até o Pique e salve todos os amigos que já estão presos.',
                    },
                    {
                      key: 'seekerVisionCone',
                      label: '👁️ Cone de Visão 3D do Procurador',
                      desc: 'Mostra no chão o alcance de visão de 11m do procurador (essencial para muretas!).',
                    },
                    {
                      key: 'hotColdRadar',
                      label: '🌡️ Termômetro Tá Frio / Tá Quente & Assobio',
                      desc: 'Habilita o pulso de escuta para quem procura e o assobio provocador para quem esconde.',
                    },
                    {
                      key: 'dogTreatsAndBall',
                      label: '🦴 Biscoito pro Caramelo & Bola na Praça',
                      desc: 'Permite dar petisco para os cães não latirem perto de você e chutar a bola de futebol.',
                    },
                    {
                      key: 'mobileVendorCover',
                      label: '🍦 Cobertura Móvel nos Vendedores',
                      desc: 'Andar colado ao carrinho de sorvete ou pipoca esconde você da visão do procurador.',
                    },
                    {
                      key: 'nightFlashlight',
                      label: '🔦 Postes Acesos, Vagalumes & Lanterna',
                      desc: 'Acende luzes reais na praça, janelas iluminadas e lanterna do procurador no horário Noite.',
                    },
                    {
                      key: 'minimapEnabled',
                      label: '🗺️ Minimapa Tático da Praça',
                      desc: 'Exibe o radar circular no canto com o Pique, esconderijos verificados e ondas de barulho.',
                    },
                    {
                      key: 'speechBubbles',
                      label: '💬 Balões de Fala & Personalidades',
                      desc: 'Exibe os gritos da turma ("1, 2, 3 Salvo!", "Corre pro pique!") e acessórios 3D.',
                    },
                  ] as const
                ).map((item) => {
                  const active = modifiers[item.key];
                  return (
                    <div
                      key={item.key}
                      onClick={() => onToggleModifier(item.key)}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition flex items-start justify-between gap-3 ${
                        active
                          ? 'bg-[#172b19] border-[#8fd66f]/50'
                          : 'bg-black/25 border-white/10 opacity-70'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold text-white">{item.label}</div>
                        <div className="text-xs text-[#a9bda5] mt-1">{item.desc}</div>
                      </div>
                      <div
                        className={`w-12 h-7 rounded-full p-1 transition flex items-center shrink-0 ${
                          active ? 'bg-[#8fd66f] justify-end' : 'bg-white/15 justify-start'
                        }`}
                      >
                        <div className="w-5 h-5 rounded-full bg-[#0a1a08] shadow" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#c8f0be]/15 bg-[#122114]/90 flex flex-col gap-2.5">
          {exportStatus && (
            <div
              className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
                exportStatus.ok
                  ? 'bg-[#17301a] border-[#8fd66f]/40 text-[#8fd66f]'
                  : 'bg-[#2a1f10] border-[#f0b958]/40 text-[#f0b958]'
              }`}
            >
              {exportStatus.message}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              onClick={handleDownloadHtml}
              disabled={exporting}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#f0b958] hover:bg-[#ffd54f] text-[#0a1a08] font-extrabold text-xs sm:text-sm shadow transition"
              title="Baixa o arquivo index.html único já compilado para subir direto no GitHub Pages"
            >
              <Download className="w-4 h-4" />
              {exporting ? 'Gerando…' : 'Baixar index.html pronto (GitHub Pages)'}
            </button>
            <button
              onClick={onClose}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#8fd66f] hover:bg-[#9fe380] text-[#0a1a08] font-extrabold text-sm shadow-lg transition"
            >
              <Play className="w-4 h-4 fill-current" />
              Voltar para a Praça 3D
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

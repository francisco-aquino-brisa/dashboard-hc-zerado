import React, { useState, useEffect } from 'react';
import { FilterState, ServerData } from './types';
import { CrossFilterState } from './utils/filterEngine';
import FilterPanel from './components/FilterPanel';
import SidebarNavigation from './components/SidebarNavigation';
import ActiveFiltersDisplay from './components/ActiveFiltersDisplay';
import TelaDesempenho from './components/TelaDesempenho';
import TelaAnalise from './components/TelaAnalise';
import TelaMatrizGerencial from './components/TelaMatrizGerencial';
import TelaJustificativaHC from './components/TelaJustificativaHC';

import TelaLeituraJustificativas from './components/TelaLeituraJustificativas';

import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart3, LayoutDashboard, Database, HelpCircle, 
  Menu, X, Sparkles, Filter, RefreshCw, Calendar, TrendingUp
} from 'lucide-react';

// Standard Initial Presets with all empty (unchecked) by default as requested
const createInitialFilters = (dados: ServerData[]): FilterState => {
  const today = new Date();
  let maxDate = today.toISOString().substring(0, 10);
  let firstDay = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
  
  if (dados && dados.length > 0) {
    const dates = dados.map(d => d.data ? String(d.data).substring(0, 10) : '').filter(Boolean).sort();
    if (dates.length > 0) {
      maxDate = dates[dates.length - 1];
      const dateObj = new Date(maxDate + 'T00:00:00');
      if (!isNaN(dateObj.getTime())) {
        firstDay = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-01`;
      }
    }
  }

  return {
    dataInicial: firstDay,
    dataFinal: maxDate, // current simulated month to date
    feriado: 'Não',
    gerente: [],
    coordenacao: [],
    supervisao: [],
    lider: [],
    consultor: [],
    canal: [],
    nicho: [],
    tipo_cidade: [],
    servico: [],
    indicador: [],
    status_venda: 'CRIADO',
    status_experiencia: 'Todos',
    agilidade: 'Todos',
    perfil_cidade: 'Todos',
  };
};

const INITIAL_CROSS_FILTERS: CrossFilterState = {
  vendedorId: null,
  gerencia: null,
  coordenacao: null,
  canal: null,
  cidade: null,
  servico: null,
};

export default function App() {
  const [dados, setDados] = useState<ServerData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Main shared states for the system
  // const [filters, setFilters] = useState<FilterState | null>(null);
  const [filters, setFilters] = useState<FilterState>(null as any);
  const [crossFilters, setCrossFilters] = useState<CrossFilterState>(INITIAL_CROSS_FILTERS);
  const [activeTab, setActiveTab] = useState<'desempenho' | 'analise_rh' | 'matriz_gerencial' | 'justificativa_hc' | 'leitura_justificativas'>('desempenho');
  const [sidebarOpen, setSidebarOpen] = useState(true);


  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setSidebarOpen(true);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);


  useEffect(() => {
    async function fetchDados() {
      try {
        const res = await fetch('/api/dados');
        if (!res.ok) {
          throw new Error('Falha ao buscar os dados comerciais do Databricks no backend.');
        }
        let serverData: ServerData[] = await res.json();
        if (!Array.isArray(serverData)) {
          throw new Error('O formato dos dados retornados pelo servidor é inválido.');
        }
        
        // Normalize all dates to YYYY-MM-DD just in case they come as ISO strings
        serverData = serverData.map(d => ({
          ...d,
          data: d.data ? String(d.data).substring(0, 10) : d.data
        }));

        setDados(serverData);
        
        const initialFilters = createInitialFilters(serverData);
        const saved = localStorage.getItem('hc_dashboard_filters_v5');
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            const validatedFilters = {
              ...initialFilters,
              ...parsed,
              gerente: Array.isArray(parsed?.gerente) ? parsed.gerente : initialFilters.gerente,
              coordenacao: Array.isArray(parsed?.coordenacao) ? parsed.coordenacao : initialFilters.coordenacao,
              supervisao: Array.isArray(parsed?.supervisao) ? parsed.supervisao : initialFilters.supervisao,
              lider: Array.isArray(parsed?.lider) ? parsed.lider : initialFilters.lider,
              consultor: Array.isArray(parsed?.consultor) ? parsed.consultor : initialFilters.consultor,
              canal: Array.isArray(parsed?.canal) ? parsed.canal : initialFilters.canal,
              nicho: Array.isArray(parsed?.nicho) ? parsed.nicho : initialFilters.nicho,
              servico: Array.isArray(parsed?.servico) ? parsed.servico : initialFilters.servico,
              indicador: Array.isArray(parsed?.indicador) ? parsed.indicador : initialFilters.indicador,
              tipo_cidade: Array.isArray(parsed?.tipo_cidade) ? parsed.tipo_cidade : initialFilters.tipo_cidade,
              feriado: parsed?.feriado || initialFilters.feriado,
              status_venda: parsed?.status_venda || initialFilters.status_venda,
              status_experiencia: parsed?.status_experiencia || initialFilters.status_experiencia,
              agilidade: parsed?.agilidade || initialFilters.agilidade,
              perfil_cidade: parsed?.perfil_cidade || initialFilters.perfil_cidade,
              dataInicial: initialFilters.dataInicial,
              dataFinal: initialFilters.dataFinal,
            };
            setFilters(validatedFilters);
          } catch (e) {
            setFilters(initialFilters);
          }
        } else {
          setFilters(initialFilters);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    }
    fetchDados();
  }, []);

  

  // Auto-save filters to localStorage
  useEffect(() => {
    if (filters) {
      localStorage.setItem('hc_dashboard_filters_v5', JSON.stringify(filters));
    }
  }, [filters]);

  const handleClearAllFilters = () => {
    if (dados) {
      setFilters(createInitialFilters(dados));
    }
    setCrossFilters(INITIAL_CROSS_FILTERS);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 text-slate-500 font-medium text-sm gap-3">
        <RefreshCw className="w-5 h-5 text-teal-600 animate-spin"/>
        <p>Carregando dados da API...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 text-red-500 font-medium text-sm gap-3 px-8 text-center">
        <X className="w-8 h-8 text-red-500" />
        <p>Erro ao conectar com a API: {error}</p>
        <p className="text-slate-500 text-xs">Verifique se o servidor backend está disponível e se a conexão com o Databricks está configurada.</p>
      </div>
    );
  }

  if (!filters) return null;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col font-sans">
      
      {/* 1. Header Banner */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs">
        <div className="max-w-[1920px] 2xl:max-w-full mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 h-16 flex items-center justify-between">
          
          <div className="flex items-center gap-3">
            {/* Mobile filter toggle menu */}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              title="Menu de Navegação"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            
            <div className="flex items-center gap-2.5">
              {/* Nova Imagem de Perfil substituindo o ícone anterior */}
              <img 
                src="https://yt3.googleusercontent.com/y__vUmwiu3SmqFvv6pBcrJtXEGZOup-fIkiWLbbHQ7QvVgPxEI9YCjSwkuGbSStfBEOki6fgFw=s900-c-k-c0x00ffffff-no-rj" 
                alt="Perfil" 
                className="w-9 h-9 rounded-xl object-cover shadow-xs border border-slate-200/80"
              />
              <div>
                {/* Ajustado o texto para Painel Executivo Geral com a cor #d41e45 */}
                <h1 className="font-display font-extrabold text-base md:text-lg tracking-tight text-[#d41e45]">
                  Brisanet 
                </h1>
                <p className="text-[10px] text-slate-400 font-bold tracking-wide uppercase leading-tight">
                  ADM. Comercial 
                </p>
              </div>
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border text-[11px] text-slate-500 font-medium">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>Ano de Referência: <strong className="text-slate-700 font-bold">2026</strong></span>
            </div>
          </div>

        </div>
      </header>

      {/* 3. Main Body Split Container */}
      <div className="flex-1 max-w-[1920px] 2xl:max-w-full w-full mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-6 flex gap-6 relative">
        
        {/* Overlay escuro no celular quando o menu estiver aberto */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden backdrop-blur-sm"
            />
          )}
        </AnimatePresence>

        {/* Collapsible Left Sidebar for Navigation */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.aside
              initial={{ opacity: 0, x: -250 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -250 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="w-64 lg:w-56 shrink-0 border-r border-slate-200/50 fixed lg:sticky left-0 top-0 lg:top-[5.5rem] h-screen lg:h-[calc(100vh-7rem)] z-50 lg:z-auto bg-white lg:bg-transparent shadow-2xl lg:shadow-none"
              id="applet-sidebar"
            >
              {/* Botão de fechar visível apenas no celular */}
              <button 
                onClick={() => setSidebarOpen(false)}
                className="absolute top-4 right-4 p-2 bg-slate-100 text-slate-500 rounded-full lg:hidden hover:bg-slate-200"
              >
                <X className="w-5 h-5" />
              </button>

              <SidebarNavigation 
                activeTab={activeTab}
                setActiveTab={(tab) => {
                  setActiveTab(tab);
                  // Fecha a sidebar automaticamente ao clicar em um menu no celular
                  if (window.innerWidth < 1024) setSidebarOpen(false); 
                }}
                setCrossFilters={setCrossFilters}
                INITIAL_CROSS_FILTERS={INITIAL_CROSS_FILTERS}
              />
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Dynamic Content Pane */}
        <main className="flex-1 min-w-0 space-y-4" id="main-content-pane">
          
          {/* Sticky Header Blocks Container */}
          <div className="sticky top-16 z-30 bg-slate-100 pt-1 pb-2.5 space-y-3.5 border-b border-slate-200/30">
            {/* Top Filter Panel */}
            <FilterPanel 
              dados={dados}
              filters={filters} 
              setFilters={setFilters} 
              isScreen2={activeTab === 'analise_rh'}
              onClearAll={handleClearAllFilters}
              activeTab={activeTab}
            />

           {/* Active Context Bar Banner */}
            {activeTab !== 'leitura_justificativas' && (
              <ActiveFiltersDisplay 
                filters={filters} 
                crossFilters={crossFilters} 
                setCrossFilters={setCrossFilters}
                isScreen2={activeTab === 'analise_rh'}
                activeTab={activeTab}
              />
            )}
          </div>

                    {/* Screen Content transitions */}
          <AnimatePresence mode="wait">
            {activeTab === 'desempenho' ? (
              <motion.div
                key="screen1"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.2 }}
              >
                <TelaDesempenho 
                  dados={dados}
                  filters={filters} 
                  setFilters={setFilters}
                  crossFilters={crossFilters}
                  setCrossFilters={setCrossFilters}
                />
              </motion.div>
            ) : activeTab === 'analise_rh' ? (
              <motion.div
                key="screen2"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.2 }}
              >
                <TelaAnalise 
                  dados={dados}
                  filters={filters} 
                  setFilters={setFilters}
                  crossFilters={crossFilters}
                  setCrossFilters={setCrossFilters}
                />
              </motion.div>
            ) : activeTab === 'matriz_gerencial' ? (
              <motion.div
                key="screen3"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.2 }}
              >
                <TelaMatrizGerencial 
                  dados={dados}
                  filters={filters} 
                  setFilters={setFilters}
                  crossFilters={crossFilters}
                  setCrossFilters={setCrossFilters}
                />
              </motion.div>
            ) : activeTab === 'justificativa_hc' ? (
              <motion.div
                key="screen4"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.2 }}
              >
                <TelaJustificativaHC 
                  dados={dados}
                  filters={filters} 
                  setFilters={setFilters}
                />
              </motion.div>
            ) : (
              <motion.div
                key="screen5"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.2 }}
              >
                <TelaLeituraJustificativas 
                  dados={dados}
                  filters={filters} 
                  setFilters={setFilters}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

      </div>
    </div>
  );
}
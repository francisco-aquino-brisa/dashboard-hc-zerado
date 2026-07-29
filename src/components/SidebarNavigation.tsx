import React from 'react';
import { LayoutDashboard, Database, BarChart3, User, Calendar, ShieldCheck, LayoutGrid, ClipboardCheck, Eye } from 'lucide-react';
import { CrossFilterState } from '../utils/filterEngine';

interface SidebarNavigationProps {
  activeTab: 'desempenho' | 'analise_rh' | 'matriz_gerencial' | 'justificativa_hc' | 'leitura_justificativas';
  setActiveTab: (tab: 'desempenho' | 'analise_rh' | 'matriz_gerencial' | 'justificativa_hc' | 'leitura_justificativas') => void;
  setCrossFilters: React.Dispatch<React.SetStateAction<CrossFilterState>>;
  INITIAL_CROSS_FILTERS: CrossFilterState;
}

export default function SidebarNavigation({
  activeTab,
  setActiveTab,
  setCrossFilters,
  INITIAL_CROSS_FILTERS,
}: SidebarNavigationProps) {
  return (
    <div className="bg-slate-50 text-slate-800 h-full flex flex-col justify-between rounded-xl shadow-lg border border-slate-200 p-4 overflow-y-auto min-h-[450px]">
      <div className="space-y-5">
        {/* Logo Section */}
        <div className="flex items-center gap-3 border-b border-slate-200 pb-5 mb-2">
          <div className="bg-gradient-to-br from-[#ff5722] to-orange-600 text-white p-2.5 rounded-xl shadow-lg shadow-orange-500/30 shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex flex-col justify-center">
            <h2 className="font-display font-extrabold text-[15px] tracking-tight text-slate-900 leading-none mb-1 truncate">
              Brisa Radar
            </h2>
            <div className="inline-flex">
              <span className="text-[9px] text-[#d41e45] font-bold tracking-[0.15em] uppercase bg-[#d41e45]/10 px-1.5 py-0.5 rounded-md">
                HC & Zero Vendas
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Menu */}
        <div className="space-y-1.5">
          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wilder block px-1 mb-1">
            Menu de Navegação
          </span>

          {/* Button TELA 1 */}
          <button
            onClick={() => {
              setActiveTab('desempenho');
              setCrossFilters(INITIAL_CROSS_FILTERS);
            }}
            className={`w-full flex items-start gap-2.5 p-2.5 rounded-lg transition-all text-left cursor-pointer group ${
              activeTab === 'desempenho'
                ? 'bg-[#ff5722] text-white shadow-md font-bold'
                : 'text-slate-500 hover:text-[#ff5722] hover:bg-orange-50'
            }`}
          >
            <LayoutDashboard className={`w-3.5 h-3.5 shrink-0 transition-colors mt-0.5 ${activeTab === 'desempenho' ? 'text-white' : 'text-slate-500 group-hover:text-[#ff5722]'}`} />
            <div className="leading-tight min-w-0">
              <span className="text-xs font-bold block truncate">Desempenho HC</span>
              <span className={`text-[9px] block mt-0.5 font-normal truncate ${activeTab === 'desempenho' ? 'text-orange-100' : 'text-slate-500'}`}>
                Ativos e Zerados
              </span>
            </div>
          </button>

          {/* Button TELA 2 */}
          <button
            onClick={() => {
              setActiveTab('analise_rh');
              setCrossFilters(INITIAL_CROSS_FILTERS);
            }}
            className={`w-full flex items-start gap-2.5 p-2.5 rounded-lg transition-all text-left cursor-pointer group ${
              activeTab === 'analise_rh'
                ? 'bg-[#ff5722] text-white shadow-md font-bold'
                : 'text-slate-500 hover:text-[#ff5722] hover:bg-orange-50'
            }`}
          >
            <Database className={`w-3.5 h-3.5 shrink-0 transition-colors mt-0.5 ${activeTab === 'analise_rh' ? 'text-white' : 'text-slate-500 group-hover:text-[#ff5722]'}`} />
            <div className="leading-tight min-w-0">
              <span className="text-xs font-bold block truncate">Análise de Produtividade</span>
              <span className={`text-[9px] block mt-0.5 font-normal truncate ${activeTab === 'analise_rh' ? 'text-orange-100' : 'text-slate-500'}`}>
                RH, Exp. e Férias
              </span>
            </div>
          </button>

          {/* Button TELA 3 - Matriz Gerencial */}
          <button
            onClick={() => {
              setActiveTab('matriz_gerencial');
              setCrossFilters(INITIAL_CROSS_FILTERS);
            }}
            className={`w-full flex items-start gap-2.5 p-2.5 rounded-lg transition-all text-left cursor-pointer group ${
              activeTab === 'matriz_gerencial'
                ? 'bg-[#ff5722] text-white shadow-md font-bold'
                : 'text-slate-500 hover:text-[#ff5722] hover:bg-orange-50'
            }`}
          >
            <LayoutGrid className={`w-3.5 h-3.5 shrink-0 transition-colors mt-0.5 ${activeTab === 'matriz_gerencial' ? 'text-white' : 'text-slate-500 group-hover:text-[#ff5722]'}`} />
            <div className="leading-tight min-w-0">
              <span className="text-xs font-bold block truncate">Matriz Gerencial</span>
              <span className={`text-[9px] block mt-0.5 font-normal truncate ${activeTab === 'matriz_gerencial' ? 'text-orange-100' : 'text-slate-500'}`}>
                Ociosidade de Regional
              </span>
            </div>
          </button>

          {/* Button TELA 4 - Justificativa HC */}
          <button
            onClick={() => {
              setActiveTab('justificativa_hc');
              setCrossFilters(INITIAL_CROSS_FILTERS);
            }}
            className={`w-full flex items-start gap-2.5 p-2.5 rounded-lg transition-all text-left cursor-pointer group ${
              activeTab === 'justificativa_hc'
                ? 'bg-[#ff5722] text-white shadow-md font-bold'
                : 'text-slate-500 hover:text-[#ff5722] hover:bg-orange-50'
            }`}
          >
            <ClipboardCheck className={`w-3.5 h-3.5 shrink-0 transition-colors mt-0.5 ${activeTab === 'justificativa_hc' ? 'text-white' : 'text-slate-500 group-hover:text-[#ff5722]'}`} />
            <div className="leading-tight min-w-0">
              <span className="text-xs font-bold block truncate">Justificar HC</span>
              <span className={`text-[9px] block mt-0.5 font-normal truncate ${activeTab === 'justificativa_hc' ? 'text-orange-100' : 'text-slate-500'}`}>
                Ociosidade Zerados
              </span>
            </div>
          </button>

            {/* Button TELA 5 - Leitura Justificativas (New Screen) */}
          <button
            onClick={() => {
              setActiveTab('leitura_justificativas');
              setCrossFilters(INITIAL_CROSS_FILTERS);
            }}
            className={`w-full flex items-start gap-2.5 p-2.5 rounded-lg transition-all text-left cursor-pointer group ${
              activeTab === 'leitura_justificativas'
                ? 'bg-[#ff5722] text-white shadow-md font-bold'
                : 'text-slate-500 hover:text-[#ff5722] hover:bg-orange-50'
            }`}
          >
            <Eye className={`w-3.5 h-3.5 shrink-0 transition-colors mt-0.5 ${activeTab === 'leitura_justificativas' ? 'text-white' : 'text-slate-500 group-hover:text-[#ff5722]'}`} />
            <div className="leading-tight min-w-0">
              <span className="text-xs font-bold block truncate">Auditar Justificativas</span>
              <span className={`text-[9px] block mt-0.5 font-normal truncate ${activeTab === 'leitura_justificativas' ? 'text-orange-100' : 'text-slate-500'}`}>
                Consultar & Avaliar
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* User Session Profile Card */}
      <div className="border-t border-slate-200 pt-3.5 mt-5">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-[#ff5722]/20 border border-teal-500/30 flex items-center justify-center text-teal-700 font-bold text-[10px] uppercase shrink-0">
            DB
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-[10px] font-bold text-slate-800 block truncate leading-none">
              Diego Barros
            </span>
            <span className="text-[8px] text-slate-500 block truncate mt-1 leading-none">
              diegobarros@grupobrisanet...
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

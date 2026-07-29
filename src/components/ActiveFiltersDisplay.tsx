import React, { useState, useEffect } from 'react';
import { FilterState } from '../types';
import { CrossFilterState } from '../utils/filterEngine';
import { X, ShieldAlert, SlidersHorizontal, Lock } from 'lucide-react';

interface ActiveFiltersDisplayProps {
  filters: FilterState;
  crossFilters: CrossFilterState;
  setCrossFilters: React.Dispatch<React.SetStateAction<CrossFilterState>>;
  isScreen2: boolean;
  activeTab?: string; // <-- ADICIONAMOS ISSO AQUI
}

export default function ActiveFiltersDisplay({
  filters,
  crossFilters,
  setCrossFilters,
  isScreen2,
  activeTab,
}: ActiveFiltersDisplayProps) {
  const [adminRule, setAdminRule] = useState<any>(null);

  useEffect(() => {
    // A MÁGICA É AQUI: Se não for a tela de justificativa, ignora a regra global!
    if (activeTab !== 'justificativa_hc') {
      setAdminRule(null);
      return;
    }

    const fetchRule = async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/regras-justificativa`);
        if (res.ok) {
          const data = await res.json();
          if (data && Object.keys(data).length > 0) {
            setAdminRule(data);
          }
        }
      } catch (e) {
        console.error("Erro ao carregar regra global", e);
      }
    };
    fetchRule();
  }, [activeTab]);

  const servicesText = adminRule?.servicos_obrigatorios
    ? adminRule.servicos_obrigatorios.split(',').join(' + ')
    : filters.servico.length === 0 
      ? 'FTTH + FWA + RENOVAÇÃO' 
      : filters.servico.map(s => s === 'INTERNET' ? 'FTTH' : s).join(' + ');

  const statusText = adminRule?.status_venda_obrigatorio 
    ? adminRule.status_venda_obrigatorio
    : filters.status_venda;

  const selectedServices = filters.servico;
  const only5gOrRenovacaoSelected = selectedServices.length > 0 && selectedServices.every(s => s === '5G' || s === 'RENOVAÇÃO');

  const hasCrossFilters =
    crossFilters.vendedorId || crossFilters.gerencia || crossFilters.coordenacao ||
    crossFilters.canal || crossFilters.cidade || crossFilters.servico;

  const removeCrossFilter = (key: keyof CrossFilterState) => setCrossFilters(prev => ({ ...prev, [key]: null }));
  
  const removeAllCrossFilters = () => {
    setCrossFilters({ vendedorId: null, gerencia: null, coordenacao: null, canal: null, cidade: null, servico: null });
  };

  return (
    <div className="bg-gradient-to-r from-slate-50 to-teal-50/20 border border-slate-200/80 rounded-xl p-4 shadow-xs mb-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-3 text-xs md:text-sm text-slate-800 font-medium">
          <span className="text-teal-600 font-bold tracking-wider text-[10px] uppercase bg-teal-50 px-2.5 py-1 rounded-md border border-teal-100/40 shrink-0">
            Contexto Ativo
          </span>
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 font-sans text-xs md:text-[14px] text-slate-900 font-semibold">
            <span className="text-slate-400 font-medium">Visualizando ➔</span>
            
            {/* Serviços */}
            <div className="flex items-center gap-1.5">
              {adminRule?.servicos_obrigatorios ? (
                <span title="Definido por Regra Global" className="flex items-center shrink-0">
                  <Lock className="w-3 h-3 text-indigo-500" />
                </span>
              ) : (
                <span className="w-2 h-2 rounded-full bg-teal-500 inline-block shrink-0 animate-pulse"></span>
              )}
              <span className="text-slate-500 font-medium">Serviços:</span>
              <span className={`font-extrabold text-[12px] px-2 py-0.5 rounded-md border shadow-3xs ${adminRule?.servicos_obrigatorios ? 'bg-indigo-50 text-indigo-800 border-indigo-200/60' : 'bg-teal-50 text-teal-800 border-teal-200/60'}`}>
                {servicesText}
              </span>
            </div>

            <span className="text-slate-300 hidden md:inline">|</span>

            {/* Status */}
            <div className="flex items-center gap-1.5">
              {adminRule?.status_venda_obrigatorio ? (
                <span title="Definido por Regra Global" className="flex items-center shrink-0">
                  <Lock className="w-3 h-3 text-indigo-500" />
                </span>
              ) : (
                <span className="w-2 h-2 rounded-full bg-indigo-500 inline-block shrink-0"></span>
              )}
              <span className="text-slate-500 font-medium">Status:</span>
              {!adminRule && only5gOrRenovacaoSelected ? (
                <span className="text-slate-500 font-medium text-[11px] bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200/60 italic">Não se aplica (Apenas p/ Internet/FWA)</span>
              ) : (
                <span className={`font-extrabold text-[12px] px-2 py-0.5 rounded-md border shadow-3xs ${adminRule?.status_venda_obrigatorio ? 'bg-indigo-50 text-indigo-800 border-indigo-200/60' : 'bg-indigo-50 text-indigo-800 border-indigo-200/60'}`}>
                  {statusText}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-500 flex items-center gap-1.5 pl-0.5">
          <SlidersHorizontal className="w-3 h-3 text-slate-400" />
          <span>Feriados: <strong className="text-slate-600 font-medium">{filters.feriado}</strong></span>
          {isScreen2 && filters.status_experiencia !== 'Todos' && (
            <span className="text-amber-700 font-semibold bg-amber-50 px-1.5 py-0.2 rounded">
              • Experiência: <strong>{filters.status_experiencia}</strong>
            </span>
          )}
          {(filters.agilidade !== 'Todos' || adminRule?.agilidade_obrigatoria) && (
            <span className="text-teal-700 font-semibold bg-teal-50/60 px-1.5 py-0.5 rounded border border-teal-100 flex items-center gap-1">
              {adminRule?.agilidade_obrigatoria && adminRule.agilidade_obrigatoria !== 'Todos' && <Lock className="w-2.5 h-2.5 text-indigo-500" />}
              • Agilidade: <strong>
                {adminRule?.agilidade_obrigatoria && adminRule.agilidade_obrigatoria !== 'Todos'
                  ? (adminRule.agilidade_obrigatoria === 'Efetivado' ? 'Efetivado m. dia' : 'Instalado m. dia')
                  : (filters.agilidade === 'Efetivado' ? 'Efetivado m. dia' : 'Instalado m. dia')}
              </strong>
            </span>
          )}
        </div>
      </div>

      {hasCrossFilters && (
        <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-lg border border-teal-100 shadow-xs">
          <span className="text-[10px] font-bold text-teal-800 uppercase tracking-tight flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse"></span>
            Filtro Cruzado por Clique:
          </span>
          {crossFilters.vendedorId && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-teal-50 text-teal-700 px-2 py-0.5 rounded border border-teal-100">
              Vendedor ID: {crossFilters.vendedorId}
              <button onClick={() => removeCrossFilter('vendedorId')} className="hover:text-red-500 ml-0.5 cursor-pointer"><X className="w-3 h-3" /></button>
            </span>
          )}
          <button onClick={removeAllCrossFilters} className="text-[10px] text-red-500 hover:text-red-700 font-semibold underline underline-offset-2 ml-1 cursor-pointer">
            Limpar Todos
          </button>
        </div>
      )}
    </div>
  );
}
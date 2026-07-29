import React, { useState, useMemo } from 'react';
import { FilterState, ServerData } from '../types';
import { 
  CrossFilterState, 
  getFilteredData, 
  getDateRangeList, 
  formatPortugueseDate, 
  getPreviousDateStr 
} from '../utils/filterEngine';
import { 
  Users, 
  Award, 
  AlertTriangle, 
  ChevronRight, 
  Sparkles, 
  Building, 
  Info, 
  TrendingDown, 
  TrendingUp, 
  MinusCircle, 
  Eye 
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  ResponsiveContainer, 
  LabelList 
} from 'recharts';

interface TelaMatrizGerencialProps {
  dados: ServerData[];
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  crossFilters: CrossFilterState;
  setCrossFilters: React.Dispatch<React.SetStateAction<CrossFilterState>>;
}

export default function TelaMatrizGerencial({
  dados,
  filters,
  setFilters,
  crossFilters,
  setCrossFilters,
}: TelaMatrizGerencialProps) {
  // Visão state: can be 'gerente' | 'coordenacao' | 'cidade' with 'gerente' as default
  const [visao, setVisao] = useState<'gerente' | 'coordenacao' | 'cidade'>('gerente');

  // State to track hovered row in Cidade table (for the sparkline eye tooltip)
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);

  // 1. Fixed constant for "DIAS ZERADO" (D-3 is the standard)
  const diasZerado = 0;

  // List of days in period for sparkline and header formatted date
  const daysList = useMemo(() => getDateRangeList(filters.dataInicial, filters.dataFinal), [filters.dataInicial, filters.dataFinal]);
  const dataMaximaFormatted = useMemo(() => formatPortugueseDate(filters.dataFinal), [filters.dataFinal]);

  // Click handler for Cidade crossfilter
  const handleCidadeClick = (cid: string) => {
    setCrossFilters(prev => ({
      ...prev,
      cidade: prev.cidade === cid ? null : cid,
    }));
  };

  // ---- Desempenho Regional Table at Cidade level (identical to Bloco 4) ----
  const regionalData = useMemo(() => {
    const formatD0 = filters.dataFinal;
    const formatD1 = getPreviousDateStr(filters.dataFinal);

    // Bypass regional cross-filters to prevent empty rows when row clicked
    const crossFiltersForRegional = {
      ...crossFilters,
      gerencia: null,
      coordenacao: null,
      cidade: null
    };

    const mainPeriodFiltered = getFilteredData(dados, filters, crossFiltersForRegional);

    const filtersD0 = { ...filters, dataInicial: formatD0, dataFinal: formatD0 };
    const filteredD0 = getFilteredData(dados, filtersD0, crossFiltersForRegional);

    const filtersD1 = { ...filters, dataInicial: formatD1, dataFinal: formatD1 };
    const filteredD1 = getFilteredData(dados, filtersD1, crossFiltersForRegional);

    const groups: { [key: string]: { id: string; name: string; periodRecords: ServerData[]; d0Records: ServerData[]; d1Records: ServerData[] } } = {};

    mainPeriodFiltered.forEach(item => {
      const key = item.cidade_vendedor || item.cidade || 'Sem Regional';
      if (!groups[key]) {
        groups[key] = { id: key, name: key, periodRecords: [], d0Records: [], d1Records: [] };
      }
      groups[key].periodRecords.push(item);
    });

    filteredD0.forEach(item => {
      const key = item.cidade_vendedor || item.cidade || 'Sem Regional';
      if (!groups[key]) {
        groups[key] = { id: key, name: key, periodRecords: [], d0Records: [], d1Records: [] };
      }
      groups[key].d0Records.push(item);
    });

    filteredD1.forEach(item => {
      const key = item.cidade_vendedor || item.cidade || 'Sem Regional';
      if (!groups[key]) {
        groups[key] = { id: key, name: key, periodRecords: [], d0Records: [], d1Records: [] };
      }
      groups[key].d1Records.push(item);
    });

return Object.values(groups).map(g => {
      // 1. Pegar o HC Ativo olhando APENAS para a data máxima do filtro (D0)
      const activeHCSet = new Set<string>();
      g.d0Records.forEach(item => {
        const sit = (item.situacao || '').trim().toUpperCase();
        if (['ATIVO', 'ATIVOS', 'ACTIVE'].includes(sit)) {
          const doc = item.documento_hc && String(item.documento_hc).trim() !== ''
            ? String(item.documento_hc).trim()
            : `MAT-${item.matricula}`;
          activeHCSet.add(doc);
        }
      });
      const totalAtivo = activeHCSet.size;

      // 2. Pegar as vendas olhando APENAS para a data máxima do filtro (D0)
      const salesMap = new Map<string, number>();
      g.d0Records.forEach(item => {
        const doc = item.documento_hc && String(item.documento_hc).trim() !== ''
          ? String(item.documento_hc).trim()
          : `MAT-${item.matricula}`;
          
        if (activeHCSet.has(doc)) {
          const currentSales = salesMap.get(doc) || 0;
          salesMap.set(doc, currentSales + (item.total_vendas || 0));
        }
      });

      let totalVenderam = 0;
      activeHCSet.forEach(doc => {
        const salesCount = salesMap.get(doc) || 0;
        if (salesCount > 0) {
          totalVenderam++;
        }
      });

      const pctVendeu = totalAtivo > 0 ? Math.round((totalVenderam / totalAtivo) * 100) : 0;
      const totalZerado = totalAtivo - totalVenderam;
      const pctZerado = totalAtivo > 0 ? Math.round((totalZerado / totalAtivo) * 100) : 0;

      // Otimização: countZeradoD0 é igual ao totalZerado calculado acima, removemos a repetição!
      const countZeradoD0 = totalZerado;

      // CÁLCULO D1 (Ontem) - Atualizado para Documento
      // ==========================================================
      const activeHCD1Set = new Set<string>();
      g.d1Records.forEach(item => {
        const sit = (item.situacao || '').trim().toUpperCase();
        if (['ATIVO', 'ATIVOS', 'ACTIVE'].includes(sit)) {
          const doc = item.documento_hc && String(item.documento_hc).trim() !== ''
            ? String(item.documento_hc).trim()
            : `MAT-${item.matricula}`;
          activeHCD1Set.add(doc);
        }
      });

      const salesMapD1 = new Map<string, number>();
      g.d1Records.forEach(item => {
        const doc = item.documento_hc && String(item.documento_hc).trim() !== ''
          ? String(item.documento_hc).trim()
          : `MAT-${item.matricula}`;
          
        if (activeHCD1Set.has(doc)) {
          const currentSales = salesMapD1.get(doc) || 0;
          salesMapD1.set(doc, currentSales + (item.total_vendas || 0));
        }
      });

      let countZeradoD1 = 0;
      activeHCD1Set.forEach(doc => {
        const d1Sales = salesMapD1.get(doc) || 0;
        if (d1Sales === 0) {
          countZeradoD1++;
        }
      });

      let d1Status: 'melhora' | 'piora' | 'estavel' = 'estavel';
      if (countZeradoD0 < countZeradoD1) d1Status = 'melhora';
      else if (countZeradoD0 > countZeradoD1) d1Status = 'piora';

      // ==========================================================
      // HISTÓRICO DIÁRIO (Gráfico de Linha) - Atualizado para Documento
      // ==========================================================
      const dailyHistory = daysList.map(dateStr => {
        const dailyRecords = g.periodRecords.filter(item => item.data === dateStr);

        const activeHCDaySet = new Set<string>();
        dailyRecords.forEach(item => {
          const sit = (item.situacao || '').trim().toUpperCase();
          if (['ATIVO', 'ATIVOS', 'ACTIVE'].includes(sit)) {
            const doc = item.documento_hc && String(item.documento_hc).trim() !== ''
              ? String(item.documento_hc).trim()
              : `MAT-${item.matricula}`;
            activeHCDaySet.add(doc);
          }
        });

        const salesMapDay = new Map<string, number>();
        dailyRecords.forEach(item => {
          const doc = item.documento_hc && String(item.documento_hc).trim() !== ''
            ? String(item.documento_hc).trim()
            : `MAT-${item.matricula}`;
            
          if (activeHCDaySet.has(doc)) {
            const currentSales = salesMapDay.get(doc) || 0;
            salesMapDay.set(doc, currentSales + (item.total_vendas || 0));
          }
        });

        let countZeradoDay = 0;
        activeHCDaySet.forEach(doc => {
          const daySales = salesMapDay.get(doc) || 0;
          if (daySales === 0) {
            countZeradoDay++;
          }
        });

        return {
          dayLabel: formatPortugueseDate(dateStr),
          zerados: countZeradoDay,
        };
      });

      return {
        id: g.id,
        col1Name: g.name,
        totalAtivo,
        totalVenderam,
        pctVendeu,
        totalZerado,
        pctZerado,
        d1Status,
        countZeradoD0,
        countZeradoD1,
        dailyHistory,
      };
    }).sort((a, b) => b.totalZerado - a.totalZerado);


  }, [dados, filters, crossFilters, daysList]);

  // 2. Filter data matching all active sidebar & cross-filters
  const filteredData = useMemo(() => getFilteredData(dados, filters, crossFilters), [dados, filters, crossFilters]);

  // Unique sellers matching criteria
  const filteredSellers = useMemo(() => {
    const map = new Map<number, ServerData>();
    filteredData.forEach(d => {
      if (!map.has(d.matricula)) map.set(d.matricula, d);
    });
    return Array.from(map.values());
  }, [filteredData]);

  const filteredProduction = filteredData;

  // 3. Filter raw data to calculate streak matching filters but EXCLUDING date range
  const filteredDataForStreak = useMemo(() => {
    return dados.filter(item => {
      // Sidebar Dropdowns
      if (filters.gerente.length > 0 && !filters.gerente.includes(item.gerente)) return false;
      if (filters.coordenacao.length > 0 && !filters.coordenacao.includes(item.coordenacao)) return false;
      if (filters.supervisao.length > 0 && (!item.supervisao || !filters.supervisao.includes(item.supervisao))) return false;
      if (filters.lider.length > 0 && (!item.lider || !filters.lider.includes(item.lider))) return false;
      if (filters.consultor.length > 0 && !filters.consultor.includes(item.consultor)) return false;
      if (filters.canal.length > 0 && !filters.canal.includes(item.canal)) return false;
      if (filters.nicho.length > 0 && !filters.nicho.includes(item.nicho)) return false;
      if (filters.tipo_cidade.length > 0 && (!(item.cidade_vendedor || item.cidade) || !filters.tipo_cidade.includes(item.cidade_vendedor || item.cidade || ""))) return false;
      if (filters.perfil_cidade && filters.perfil_cidade !== 'Todos' && item.tipo_cidade !== filters.perfil_cidade) return false;
      if (filters.servico.length > 0 && !filters.servico.includes(item.servico)) return false;
      if (filters.indicador && filters.indicador.length > 0 && (!item.indicador || !filters.indicador.includes(item.indicador))) return false;

      // Experiencia
      const statusExp = (item.status_experiencia || '').trim().toUpperCase();
      if (filters.status_experiencia === 'Experiência' && statusExp !== 'EXPERIENCIA') return false;
      if (filters.status_experiencia === 'Efetivo' && statusExp !== 'EFETIVO') return false;

      // Status da Venda
      const services = filters.servico;
      const isLockIgnored = services.length > 0 && services.every(s => s === '5G' || s === 'RENOVAÇÃO' || s === 'RENOVACAO');
      const isStatusActiveForService = item.servico === 'INTERNET' || item.servico === 'FWA';
      if (isStatusActiveForService && !isLockIgnored) {
        if (String(item.status_venda).toUpperCase() !== String(filters.status_venda).toUpperCase()) return false;
      }

      // Agilidade
      if (filters.agilidade === 'Efetivado') {
        if (item.efetivado_mesmo_dia !== 'SIM') return false;
      } else if (filters.agilidade === 'Instalado') {
        if (item.instalado_mesmo_dia !== 'SIM') return false;
      }

      return true;
    });
  }, [dados, filters]);

  // Create O(1) map of matricula + date to total_vendas
  const salesMapForStreak = useMemo(() => {
    const map = new Map<string, number>();
    filteredDataForStreak.forEach(d => {
      const key = `${d.matricula}-${d.data}`;
      map.set(key, (map.get(key) || 0) + (d.total_vendas || 0));
    });
    return map;
  }, [filteredDataForStreak]);

  // 4. Group production sales in selected range to know if seller made any sale
  const totalVendasPeriodo = useMemo(() => {
    const map = new Map<number, number>();
    filteredProduction.forEach(p => {
      if (p.total_vendas > 0) {
        map.set(p.matricula, (map.get(p.matricula) || 0) + p.total_vendas);
      }
    });
    return map;
  }, [filteredProduction]);

  // 5. Generate list of checking dates going backwards from dataFinal
  const checkDates = useMemo(() => {
    const list: string[] = [];
    const current = new Date(filters.dataFinal + 'T00:00:00');
    if (isNaN(current.getTime())) return [];
    
    for (let i = 0; i < diasZerado; i++) {
      const d = new Date(current);
      d.setDate(d.getDate() - i);
      list.push(d.toISOString().split('T')[0]);
    }
    return list;
  }, [filters.dataFinal, diasZerado]);

  // 6. Compute Ociosidade matrix for each selected Visão (Gerente, Coordenação, Cidade)
  // 6. Compute Ociosidade matrix for each selected Visão (Gerente, Coordenação, Cidade)
  const gerentesGroupedData = useMemo(() => {
    // 1. Isolar APENAS os dados da data máxima do filtro (D0)
    const d0Records = filteredData.filter(item => item.data === filters.dataFinal);

    // 2. Agrupar os ativos e calcular vendas APENAS no D0
    const groups: {
      [key: string]: {
        ativos: Map<string, ServerData>; // Map de Documento -> Dados do vendedor
        vendas: Map<string, number>;     // Map de Documento -> Total de vendas no D0
      }
    } = {};

    d0Records.forEach(item => {
      const sit = (item.situacao || '').trim().toUpperCase();
      if (['ATIVO', 'ATIVOS', 'ACTIVE'].includes(sit)) {
        // Usa a mesma regra do documento pra bater com a Tabela
        const doc = item.documento_hc && String(item.documento_hc).trim() !== ''
          ? String(item.documento_hc).trim()
          : `MAT-${item.matricula}`;

        let g = '';
        if (visao === 'gerente') {
          g = item.gerente || 'Sem Gerente';
        } else if (visao === 'coordenacao') {
          g = item.coordenacao || 'Sem Coordenação';
        } else {
          g = item.cidade_vendedor || item.cidade || 'Sem Cidade';
        }

        if (!groups[g]) {
          groups[g] = { ativos: new Map(), vendas: new Map() };
        }

        // Se o vendedor não estava no Map, adiciona (isso resolve duplicidade de linhas no D0)
        if (!groups[g].ativos.has(doc)) {
          groups[g].ativos.set(doc, item);
        }

        // Soma as vendas DESSE documento no D0
        const currentSales = groups[g].vendas.get(doc) || 0;
        groups[g].vendas.set(doc, currentSales + (item.total_vendas || 0));
      }
    });

    // 3. Montar o array final que os cards usam para renderizar
    const mappedGroups = Object.keys(groups).sort().map(groupKey => {
      const grupo = groups[groupKey];
      const totalHC = grupo.ativos.size;

      const zeradosSellers: any[] = [];
      let totalVenderam = 0;

      // Classifica se o cara vendeu ou zerou com base apenas nas vendas de D0
      grupo.ativos.forEach((vendedor, doc) => {
        const sales = grupo.vendas.get(doc) || 0;
        if (sales > 0) {
          totalVenderam++;
        } else {
          zeradosSellers.push(vendedor);
        }
      });

      const totalZerados = zeradosSellers.length;
      const pctOciosidade = totalHC > 0 ? parseFloat(((totalZerados / totalHC) * 100).toFixed(1)) : 0;

      return {
        grupoKey: groupKey,
        totalHC,
        totalVenderam,
        totalZerados,
        pctOciosidade,
        zeradosSellers: zeradosSellers.map(v => ({
          matricula: v.matricula,
          consultor: v.consultor,
          cidade: visao === 'cidade' ? (v.coordenacao || 'N/A') : (visao === 'gerente' ? (v.coordenacao || 'N/A') : (v.cidade_vendedor || v.cidade || 'N/A')),
        })),
      };
    });

    // Sort by Percentual de Ociosidade (pctOciosidade) in descending order (do maior para o menor)
    return mappedGroups.sort((a, b) => b.pctOciosidade - a.pctOciosidade);
  }, [filteredData, filters.dataFinal, visao]);

  // Determine indicator color based on percentage severity
  const getOciosidadeColorClass = (pct: number) => {
    if (pct === 100) {
      return {
        text: 'text-red-700',
        bg: 'bg-red-50',
        border: 'border-red-100',
        badge: 'bg-red-100 text-red-800 border-red-200'
      };
    }
    if (pct >= 75) {
      return {
        text: 'text-rose-600',
        bg: 'bg-rose-50/55',
        border: 'border-rose-100',
        badge: 'bg-rose-100 text-rose-800 border-rose-200'
      };
    }
    if (pct >= 50) {
      return {
        text: 'text-amber-600',
        bg: 'bg-amber-50/55',
        border: 'border-amber-100',
        badge: 'bg-amber-100 text-amber-800 border-amber-200'
      };
    }
    if (pct === 0) {
      return {
        text: 'text-emerald-700',
        bg: 'bg-emerald-50',
        border: 'border-emerald-100',
        badge: 'bg-emerald-100 text-emerald-800 border-emerald-200'
      };
    }
    return {
      text: 'text-teal-600',
      bg: 'bg-teal-50/30',
      border: 'border-teal-100',
      badge: 'bg-teal-50 text-teal-800 border-teal-100'
    };
  };

  return (
    <div className="space-y-4" id="tela-matriz-gerencial">
      {/* 1. Sleek borderless header closer to context bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1 pb-1">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-1.5 animate-fade-in">
            <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
            <h2 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Módulo Integrado ➔ <span className="text-teal-700 font-extrabold text-[12px] uppercase">Matriz de Ociosidade por {visao === 'gerente' ? 'Gerente' : visao === 'coordenacao' ? 'Coordenação' : 'Cidade'} (D-3)</span>
            </h2>
          </div>
          
          {/* Dynamic selector buttons to toggle view between Gerente, Coordenação, Cidade */}
          <div className="flex bg-slate-100 p-0.5 rounded-lg gap-1 border border-slate-200/55 self-start shadow-2xs">
            {(['gerente', 'coordenacao', 'cidade'] as const).map(opcao => (
              <button
                key={opcao}
                type="button"
                onClick={() => setVisao(opcao)}
                className={`py-1 px-3 text-[10px] rounded-md font-bold transition-all uppercase tracking-tight cursor-pointer ${
                  visao === opcao
                    ? 'bg-white text-teal-600 shadow-3xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {opcao === 'gerente' ? 'Gerente' : opcao === 'coordenacao' ? 'Coordenação' : 'Cidade'}
              </button>
            ))}
          </div>
        </div>
        <p className="text-[11px] text-amber-900 bg-amber-50/80 border border-amber-100 px-2.5 py-0.5 rounded-md flex items-center gap-1 font-medium shadow-2xs">
          Dados referentes a: <strong className="text-amber-950 font-extrabold font-mono text-[11px]">{filters.dataFinal.split('-').reverse().join('/')}</strong>
        </p>
      </div>

      {/* 2. Grid Horizontal Scrollable List OR Flat Bloco 4 Table for 'cidade' */}
      {visao === 'cidade' ? (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden animate-fade-in" id="tabela-regional-cidade-matriz">
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-sm text-slate-800 flex items-center gap-2">
                <Building className="w-4 h-4 text-teal-600" />
                Desempenho Regional por Cidade (Assim como Bloco 4)
              </h3>
            </div>
          </div>
          <div className="overflow-x-auto lg:overflow-visible">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="p-3 tracking-wider">Cidade</th>
                  <th className="p-3 text-center tracking-wider">Total HC Ativo</th>
                  <th className="p-3 text-center tracking-wider">QTD. HC Vendeu</th>
                  <th className="p-3 text-center tracking-wider">% QTD. HC Vendeu</th>
                  <th className="p-3 text-center tracking-wider bg-red-50/50 text-red-700">Total HC que Zerou</th>
                  <th className="p-3 text-center tracking-wider bg-red-50/50 text-red-700">% HC que Zerou</th>
                  <th className="p-3 text-center tracking-wider">Comparativo D-1</th>
                  <th className="p-3 text-center tracking-wider">Obs.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {regionalData.map((row, idx) => {
                  const isSelected = crossFilters.cidade === row.col1Name;

                  return (
                    <tr
                      key={row.id}
                      className={`transition-colors group cursor-pointer ${
                        isSelected
                          ? 'bg-teal-50/40 border-l-2 border-l-teal-600 font-medium hover:bg-teal-50/50'
                          : 'hover:bg-slate-50/80'
                      }`}
                      onClick={() => handleCidadeClick(row.col1Name)}
                    >
                      <td className="p-3 font-semibold text-slate-900 flex items-center gap-1.5 capitalize">
                        <span className={`w-1.5 h-1.5 rounded-full transition-colors ${
                          isSelected ? 'bg-teal-600 scale-125' : 'bg-teal-400 group-hover:bg-teal-600'
                        }`}></span>
                        <span className={isSelected ? 'text-teal-700 font-bold' : ''}>
                          {row.col1Name}
                        </span>
                        {isSelected && (
                          <span className="inline-flex items-center justify-center bg-teal-100 text-teal-800 text-[10px] font-extrabold px-1.5 py-0.5 rounded-lg uppercase tracking-wider scale-95 origin-left">
                            Filtrado
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-center font-mono">{row.totalAtivo}</td>
                      <td className="p-3 text-center font-mono">{row.totalVenderam}</td>
                      <td className="p-3 text-center font-mono">{row.pctVendeu}%</td>
                      
                      <td className="p-3 text-center font-mono font-bold bg-rose-50/40 text-red-700">
                        {row.totalZerado}
                      </td>
                      <td className="p-3 text-center font-mono font-bold bg-rose-50/40 text-red-700">
                        {row.pctZerado}%
                      </td>

                      <td className="p-3 text-center font-mono">
                        <div className="flex items-center justify-center gap-1.5">
                          {row.countZeradoD0 < row.countZeradoD1 ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded" title={`Melhorou em ${row.countZeradoD1 - row.countZeradoD0} HC (de ${row.countZeradoD1} para ${row.countZeradoD0})`}>
                              <TrendingDown className="w-3.5 h-3.5" />
                              <span>-{row.countZeradoD1 - row.countZeradoD0}</span>
                            </span>
                          ) : row.countZeradoD0 > row.countZeradoD1 ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded" title={`Piorou em ${row.countZeradoD0 - row.countZeradoD1} HC (de ${row.countZeradoD1} para ${row.countZeradoD0})`}>
                              <TrendingUp className="w-3.5 h-3.5" />
                              <span>+{row.countZeradoD0 - row.countZeradoD1}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                              <MinusCircle className="w-3.5 h-3.5" />
                              <span>0</span>
                            </span>
                          )}
                        </div>
                      </td>

                      <td 
                        className="p-3 text-center relative font-sans"
                        onMouseEnter={() => setHoveredRowId(row.id)}
                        onMouseLeave={() => setHoveredRowId(null)}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-center">
                          <span className="p-1 px-2 rounded-md hover:bg-slate-100 transition-all text-slate-400 hover:text-teal-600 cursor-help">
                            <Eye className="w-4 h-4 shrink-0" />
                          </span>
                        </div>

                        {hoveredRowId === row.id && (
                          <div className={`absolute right-full mr-2 z-50 bg-white border border-slate-200 p-4 rounded-xl shadow-2xl w-[420px] custom-tooltip-shadow pointer-events-none animate-in duration-150 ${
                            idx < 3 ? 'top-0 slide-in-from-top-2' : 'bottom-0 slide-in-from-bottom-2'
                          }`}>
                            <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-2.5">Trend Ociosidade (HC Zerado): {row.col1Name}</p>
                            <div className="h-36 w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={row.dailyHistory} margin={{ top: 15, right: 12, left: -22, bottom: 15 }}>
                                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                  <XAxis 
                                    dataKey="dayLabel" 
                                    tick={{ fontSize: 8, fill: '#64748b' }} 
                                    stroke="#e2e8f0" 
                                    tickLine={false} 
                                    axisLine={false}
                                    tickFormatter={(val: string) => val ? val.replace(' - ', '-') : ''}
                                  />
                                  <YAxis 
                                    tick={{ fontSize: 8, fill: '#64748b' }} 
                                    stroke="#e2e8f0" 
                                    tickLine={false} 
                                    axisLine={false} 
                                    width={18}
                                    domain={[0, 'dataMax + 1']}
                                  />
                                  <Area type="monotone" dataKey="zerados" stroke="#ef4444" fill="#fee2e2" strokeWidth={1.5} dot={{ r: 3.5, fill: '#ef4444' }}>
                                    <LabelList 
                                      dataKey="zerados" 
                                      position="top" 
                                      style={{ fill: '#dc2626', fontSize: '9px', fontWeight: 'bold' }} 
                                    />
                                  </Area>
                                </AreaChart>
                              </ResponsiveContainer>
                            </div>
                            <p className="text-[9px] text-slate-400 mt-2 text-center">Dias do período selecionado (Trend diária)</p>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="w-full overflow-x-auto pb-4 snap-x flex gap-4 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
          {gerentesGroupedData.length === 0 ? (
            <div className="w-full bg-white p-12 border border-slate-200 rounded-xl text-center flex flex-col items-center justify-center gap-2 animate-fade-in">
              <AlertTriangle className="w-8 h-8 text-amber-500" />
              <p className="text-sm font-bold text-slate-700">Nenhum registro encontrado com os filtros atuais.</p>
              <p className="text-xs text-slate-400">Tente ajustar seus filtros na barra superior.</p>
            </div>
          ) : (
            gerentesGroupedData.map((data) => {
              const colors = getOciosidadeColorClass(data.pctOciosidade);
              return (
                <div
                  key={data.grupoKey}
                  className="w-64 shrink-0 bg-white border border-slate-200 rounded-xl shadow-xs transition-all hover:shadow-sm snap-start flex flex-col h-[550px]"
                >
                  {/* 3. Coluna Cabeçalho (Card do Grupo) */}
                  <div className={`px-3 py-2 border-b border-slate-100 ${colors.bg} rounded-t-xl shrink-0 space-y-1.5`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">
                        {visao === 'gerente' ? 'Gerente' : 'Coordenação'}
                      </span>
                      <span className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded border ${colors.badge}`}>
                        {data.pctOciosidade === 100 ? 'ALERTA MÁX' : 'REGIONAL'}
                      </span>
                    </div>
                    
                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-tight truncate leading-none" title={data.grupoKey}>
                      {data.grupoKey}
                    </h3>

                    {/* Giant ociosidade percent indicator */}
                    <div className="text-center py-1 flex flex-col items-center justify-center gap-0.5">
                      <span className={`text-2xl font-extrabold tracking-tight font-mono leading-none ${colors.text}`}>
                        {data.pctOciosidade}%
                      </span>
                      <span className="text-[9px] font-bold uppercase text-slate-400 tracking-wide leading-none">
                        OCIOSIDADE COMERCIAL
                      </span>
                    </div>

                    {/* KPI Grid Metrics (3 Internal Columns) */}
                    <div className="grid grid-cols-3 gap-1 bg-white/70 backdrop-blur-xs p-1 rounded-lg border border-slate-200/40 text-center">
                      <div>
                        <span className="text-[8px] font-bold text-slate-400 block uppercase leading-none">Total HC Ativo</span>
                        <span className="text-[11px] font-bold text-slate-700 font-mono mt-0.5 block leading-none">{data.totalHC}</span>
                      </div>
                      <div>
                        <span className="text-[8px] font-bold text-slate-400 block uppercase leading-none">Venderam</span>
                        <span className="text-[11px] font-bold text-teal-600 font-mono mt-0.5 block leading-none">{data.totalVenderam}</span>
                      </div>
                      <div>
                        <span className="text-[8px] font-bold text-rose-500 block uppercase leading-none">
                          Zerado {diasZerado}D
                        </span>
                        <span className="text-[11px] font-bold text-rose-600 font-mono mt-0.5 block leading-none">{data.totalZerados}</span>
                      </div>
                    </div>
                  </div>

                  {/* 4. Coluna Corpo (Tabela detalhada de vendedores) - Scroll interno */}
                  <div className="flex-1 overflow-y-auto p-2 min-h-0 bg-slate-50/30">
                    <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-200/80">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Lista de Zerados ({data.totalZerados})
                      </span>
                      <span className="text-[9px] text-slate-400 bg-slate-100 px-1 py-0.5 rounded">
                        Ref: D-{diasZerado}
                      </span>
                    </div>

                    {data.zeradosSellers.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center p-6 text-center text-slate-400 text-xs">
                        <Award className="w-6 h-6 text-emerald-500 mb-1" />
                        <p className="font-bold text-slate-700 text-[11px]">Meta 100% batida!</p>
                        <p className="text-[10px]">Nenhum HC zerado há {diasZerado} dias.</p>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-slate-200 overflow-hidden bg-white">
                        <table className="w-full text-left border-collapse font-sans">
                          <thead>
                            <tr className="bg-slate-50 text-[9px] font-bold text-slate-500 border-b border-slate-200">
                              <th className="py-1 px-1.5 text-center w-6">Nº</th>
                              <th className="py-1 px-1.5">NOME</th>
                              <th className="py-1 px-1.5 text-right">CIDADE</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-[11px]">
                            {data.zeradosSellers.map((seller, index) => (
                              <tr key={seller.matricula} className="hover:bg-slate-50">
                                <td className="py-1 px-1.5 text-center text-slate-400 font-mono text-[9px]/none">
                                  {index + 1}
                                </td>
                                <td className="py-1 px-1.5 text-slate-700 leading-tight">
                                  <p className="font-medium truncate max-w-[100px]" title={seller.consultor}>
                                    {seller.consultor}
                                  </p>
                                  <span className="text-[8px] text-slate-400 font-mono shrink-0">
                                    Matr: {seller.matricula}
                                  </span>
                                </td>
                                <td className="py-1 px-1.5 text-right text-slate-500 truncate max-w-[65px]" title={seller.cidade}>
                                  {seller.cidade}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

    </div>
  );
}

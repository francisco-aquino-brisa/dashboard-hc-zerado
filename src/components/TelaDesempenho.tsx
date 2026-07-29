import React, { useState, useMemo } from 'react';
import { FilterState, ServerData, Holiday } from '../types';
import { CrossFilterState, getFilteredData, getDateRangeList, formatPortugueseDate, getPreviousDateStr, HOLIDAYS, isHoliday, getBusinessDaysCount } from '../utils/filterEngine';
import { fn_FiltroDiaUtil, fn_SomaVendas, fn_Total_HC_Ativos, fn_HC_Zerados_Diario, fn_MaxDiasUteis } from '../utils/coreLogic';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ChartTooltip,
  Legend,
  LineChart,
  AreaChart,
  Area,
  LabelList,
} from 'recharts';
import { 
  Users, Briefcase, Award, AlertTriangle, TrendingUp, TrendingDown, MinusCircle, 
  MapPin, HelpCircle, ArrowRight, Sparkles, Building, ChevronLeft, Search, User, X,
  Info, Eye
} from 'lucide-react';

interface TelaDesempenhoProps {
  dados: ServerData[];
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  crossFilters: CrossFilterState;
  setCrossFilters: React.Dispatch<React.SetStateAction<CrossFilterState>>;
}

export default function TelaDesempenho({
  dados,
  filters,
  setFilters,
  crossFilters,
  setCrossFilters,
}: TelaDesempenhoProps) {
  // ---- Local Views State ----
  const [hierarquiaVisao, setHierarquiaVisao] = useState<'gerencia' | 'coordenacao' | 'cidade'>('gerencia');
  const [desempenhoIndividualVisao, setDesempenhoIndividualVisao] = useState<'Desempenho' | 'Zerando Hoje'>('Zerando Hoje');
  const [matrizVisao, setMatrizVisao] = useState<'vendedor' | 'gerencia' | 'coordenacao' | 'cidade'>('vendedor');
  const [pduModo, setPduModo] = useState<'acumulado' | 'mensal'>('acumulado');
  const [bloco3Feriado, setBloco3Feriado] = useState<'Sim' | 'Não' | 'Todos'>('Não');
  
  // Matrix local seller search query filter
  const [matrizSearch, setMatrizSearch] = useState('');

  // Row sparkline hover states (for Bloco 4 Tooltip Customizado)
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);

  // Bloco 5 hover states for custom tooltips
  const [hoveredVendedorIdObs, setHoveredVendedorIdObs] = useState<number | null>(null);

  // Cell hover states for Bloco 6 breakdown tooltips
  const [hoveredCell, setHoveredCell] = useState<{
    rowKey: string;
    day: string;
    value: number;
    service: string;
    vendedorId: string;
    x: number;
    y: number;
    parentWidth?: number;
  } | null>(null);

  // ---- Engine Calculations ----
  const filteredData = useMemo(() => getFilteredData(dados, filters, crossFilters), [dados, filters, crossFilters]);
  const filteredSellers = useMemo(() => {
    const map = new Map<number, ServerData>();
    filteredData.forEach(d => { if(!map.has(d.matricula)) map.set(d.matricula, d) });
    return Array.from(map.values());
  }, [filteredData]);
  const filteredProduction = filteredData;

  // List of active days in the filtered range
  const daysList = useMemo(() => getDateRangeList(filters.dataInicial, filters.dataFinal), [filters.dataInicial, filters.dataFinal]);

  // Maximum date (Data Final) warning reference
  const dataMaximaFormatted = useMemo(() => {
    const parts = filters.dataFinal.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return filters.dataFinal;
  }, [filters.dataFinal]);

  // Handle active status for Quadro Geral at dataFinal
  const listQuadroGeral = useMemo(() => {
    // Returns sellers filtered by demographics
    return filteredSellers;
  }, [filteredSellers]);

 const statsQuadroGeral = useMemo(() => {
    // 1. Group headcount by their normalized situation
    const counts: { [category: string]: Set<string> } = {
      'Ativos': new Set<string>(),
      'Férias': new Set<string>(),
      'Maternidade': new Set<string>(),
      'INSS': new Set<string>(),
    };

    // 2. REGRA DO BLOCO 3: Descobre a data máxima dentro do período filtrado
    // Isso garante que estamos tirando uma "foto" do último dia válido, 
    // assim como o Bloco 3 isola o array dia por dia.
    const sortedValidDates = Array.from(new Set(filteredData.map(d => d.data))).sort();
    const maxDate = sortedValidDates[sortedValidDates.length - 1] || filters.dataFinal;

    // 3. Aplica o filtro da data para limpar duplicidades de status do mesmo vendedor
    const dataOnMaxDate = filteredData.filter(item => item.data === maxDate);

    // 4. Faz a contagem com base apenas na foto do dia final
    dataOnMaxDate.forEach(item => {
      const doc = item.documento_hc || `CPF-${item.matricula}`;
      const s = (item.situacao || '').trim().toUpperCase();
      let category = 'Outros';
      
      if (s === 'ATIVO' || s === 'ATIVOS' || s === 'ACTIVE') {
        category = 'Ativos';
      } else if (s === 'FÉRIAS' || s === 'FERIAS') {
        category = 'Férias';
      } else if (s.includes('MATERNIDADE') || s === 'LICENÇA MATERNIDADE') {
        category = 'Maternidade';
      } else if (s === 'INSS') {
        category = 'INSS';
      } else if (item.situacao) {
        category = item.situacao.trim().charAt(0).toUpperCase() + item.situacao.trim().slice(1).toLowerCase();
      }

      if (!counts[category]) {
        counts[category] = new Set<string>();
      }
      counts[category].add(doc);
    });

    const allDocs = new Set<string>();
    dataOnMaxDate.forEach(item => {
      allDocs.add(item.documento_hc || `CPF-${item.matricula}`);
    });
    const total = allDocs.size;

    const preferredOrder = ['Ativos', 'Férias', 'Maternidade', 'INSS'];
    
    // Find other categories that have count > 0 and are not in preferred order
    const otherCategories = Object.keys(counts)
      .filter(cat => !preferredOrder.includes(cat) && counts[cat].size > 0)
      .sort();

    const orderedCategories = [...preferredOrder, ...otherCategories];

    const items = orderedCategories.map(cat => {
      const count = counts[cat]?.size || 0;
      return {
        id: cat.toLowerCase().replace(/\s+/g, '-'),
        label: cat,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
      };
    }).filter(i => i.count > 0);

    return {
      total,
      items,
    };
  }, [filteredData, filters.dataFinal]); // <--- Dependência atualizada


  // ---- Bloco 2: Totalizadores de Produção ----
  const totalizers = useMemo(() => {
    // Calling fn_SomaVendas with 'servico' grouping
    const salesByService = fn_SomaVendas(filteredData, 'servico');

    return {
      ftthCount: salesByService['INTERNET'] || 0,
      fwaCount: salesByService['FWA'] || 0,
      chipsCount: salesByService['5G'] || 0,
      renovacoesCount: (salesByService['RENOVAÇÃO'] || 0) + (salesByService['RENOVACAO'] || 0),
    };
  }, [filteredData]);

  // ---- Bloco 3: Quantidade de HC Zerado por Dia (Combination Chart) ----
  // ---- Bloco 3: Quantidade de HC Zerado por Dia (Combination Chart) ----
  const diagramCombinationData = useMemo(() => {
    
    // 1. Filtra a lista de dias do eixo X conforme a regra local do Bloco 3
    const diasFiltrados = daysList.filter(dateStr => {
      const recordsForDate = dados.filter(item => item.data === dateStr);
      const isFeriadoNoBanco = recordsForDate.some(item => {
        const flag = String(item.flag_feriado || '').trim().toUpperCase();
        return flag.startsWith('SIM');
      });

      // Lemos agora do estado local 'bloco3Feriado'
      if (bloco3Feriado === 'Não' && isFeriadoNoBanco) return false;
      if (bloco3Feriado === 'Sim' && !isFeriadoNoBanco) return false;

      return true;
    });

    // 2. Mapeia os dias sobreviventes para gerar as barras
    return diasFiltrados.map(dateStr => {
      const dailyRecords = filteredData.filter(item => item.data === dateStr);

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
      const totalAtivos = activeHCDaySet.size;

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

      let countZerado = 0;
      activeHCDaySet.forEach(doc => {
        const daySales = salesMapDay.get(doc) || 0;
        if (daySales === 0) {
          countZerado++;
        }
      });

      const pctZerado = totalAtivos > 0 ? parseFloat(((countZerado / totalAtivos) * 100).toFixed(1)) : 0;

      return {
        dateRaw: dateStr,
        name: formatPortugueseDate(dateStr), 
        ativos: totalAtivos,
        zerados: countZerado,
        ativosRestantes: Math.max(0, totalAtivos - countZerado), 
        pctZerado: pctZerado,
      };
    });
  // 🚀 IMPORTANTE: Atualize a dependência para ler o estado local 'bloco3Feriado'
  }, [daysList, filteredData, dados, bloco3Feriado]);

  // ---- Bloco 4: Desempenho Regional Table (Gerência > Coordenação > Cidade) ----
  const regionalData = useMemo(() => {
    const formatD0 = filters.dataFinal;
    const formatD1 = getPreviousDateStr(filters.dataFinal);

    // To prevent the table rows from being filtered/disappearing when clicking a row,
    // we bypass regional cross-filters for this table itself
    const crossFiltersForRegional = {
      ...crossFilters,
      gerencia: null,
      coordenacao: null,
      cidade: null
    };

    const mainPeriodFiltered = getFilteredData(dados, filters, crossFiltersForRegional);

    // Apply filters for D0 and D1 to get precise data
    const filtersD0 = { ...filters, dataInicial: formatD0, dataFinal: formatD0 };
    const filteredD0 = getFilteredData(dados, filtersD0, crossFiltersForRegional);

    const filtersD1 = { ...filters, dataInicial: formatD1, dataFinal: formatD1 };
    const filteredD1 = getFilteredData(dados, filtersD1, crossFiltersForRegional);

    // Grouping records
    const groups: { [key: string]: { id: string; name: string; periodRecords: ServerData[]; d0Records: ServerData[]; d1Records: ServerData[] } } = {};

    mainPeriodFiltered.forEach(item => {
      let key = '';
      if (hierarquiaVisao === 'gerencia') key = item.gerente;
      else if (hierarquiaVisao === 'coordenacao') key = item.coordenacao;
      else key = item.cidade_vendedor || item.cidade || '';

      const groupKey = key || 'Sem Regional';

      if (!groups[groupKey]) {
        groups[groupKey] = { id: groupKey, name: groupKey, periodRecords: [], d0Records: [], d1Records: [] };
      }
      groups[groupKey].periodRecords.push(item);
    });

    filteredD0.forEach(item => {
      let key = '';
      if (hierarquiaVisao === 'gerencia') key = item.gerente;
      else if (hierarquiaVisao === 'coordenacao') key = item.coordenacao;
      else key = item.cidade_vendedor || item.cidade || '';

      const groupKey = key || 'Sem Regional';

      if (!groups[groupKey]) {
        groups[groupKey] = { id: groupKey, name: groupKey, periodRecords: [], d0Records: [], d1Records: [] };
      }
      groups[groupKey].d0Records.push(item);
    });

    filteredD1.forEach(item => {
      let key = '';
      if (hierarquiaVisao === 'gerencia') key = item.gerente;
      else if (hierarquiaVisao === 'coordenacao') key = item.coordenacao;
      else key = item.cidade_vendedor || item.cidade || '';

      const groupKey = key || 'Sem Regional';

      if (!groups[groupKey]) {
        groups[groupKey] = { id: groupKey, name: groupKey, periodRecords: [], d0Records: [], d1Records: [] };
      }
      groups[groupKey].d1Records.push(item);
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

      // Otimização: countZeradoD0 é exatamente igual ao totalZerado calculado acima!
      // Isso elimina mais de 20 linhas de código repetido que você tinha antes.
      const countZeradoD0 = totalZerado;

      // Passo C: Calcular o "Total HC que Zerou" apenas para os registros que aconteceram no dia imediatamente anterior (Data Max - 1 dia, ou seja, D-1).
      // ==========================================================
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

  }, [dados, filters, crossFilters, hierarquiaVisao, daysList]);

  // ---- Bloco 5: Desempenho Individual and Ociosidade ----
  const diasUteisTotaisNoMes = 22; // Hard calculation for month of June 2026.
  const diasUteisDecorridos = useMemo(() => {
    // calculated from dataInicial to dataFinal excluding weekends and potentially holidays
    return getBusinessDaysCount(filters.dataInicial, filters.dataFinal, filters.feriado === 'Não');
  }, [filters.dataInicial, filters.dataFinal, filters.feriado]);

  const individualSellersData = useMemo(() => {
    let baseList = listQuadroGeral;

    // Get the set of valid business dates in the selected range
    const validWorkingDates = new Set(fn_FiltroDiaUtil(filteredData).map(r => r.data));

    if (desempenhoIndividualVisao === 'Zerando Hoje') {
      // ZERANDO HOJE: Filtrar a lista exibindo apenas consultores (situacao == 'ATIVO') onde fn_SomaVendas(consultor, MAX(data)) == 0 (desde que o MAX(data) passe em fn_FiltroDiaUtil())
      const sortedValidDates = Array.from(validWorkingDates).sort();
      const maxDate = sortedValidDates[sortedValidDates.length - 1];

        baseList = baseList.filter(v => {
        const isAtivo = ['ATIVO', 'ATIVOS', 'ACTIVE'].includes((v.situacao || '').trim().toUpperCase());
        if (!isAtivo) return false;
        if (!maxDate) return true;

        const salesByMatricula = fn_SomaVendas(filteredData, 'matricula', maxDate);
        const totalVendas = salesByMatricula[v.matricula] || 0;
        return totalVendas === 0;
      });
    } else {
      // RECORRÊNCIA MÊS: Exibir lista completa de consultores (situacao == 'ATIVO') com os cálculos acima
      baseList = baseList.filter(v => {
        const sit = (v.situacao || '').trim().toUpperCase();
        return sit === 'ATIVO' || sit === 'ATIVOS' || sit === 'ACTIVE';
      });
    }

    return baseList.map(v => {
      // Apply fn_FiltroDiaUtil() to all records of the seller
      const sellerRecords = filteredData.filter(p => p.matricula === v.matricula);
      const sellerValidRecords = fn_FiltroDiaUtil(sellerRecords);

      // Total sales in period
      const totalVendasPeriodo = sellerValidRecords.reduce((sum, item) => sum + item.total_vendas, 0);

      const velocity = diasUteisDecorridos > 0 ? (totalVendasPeriodo / diasUteisDecorridos) : 0;
      const projections = Math.round(velocity * diasUteisTotaisNoMes);

      // Group by date to get SUM(total_vendas) on each date
      const salesByDate = fn_SomaVendas(sellerValidRecords, 'data');

      let totalDiasComVenda = 0;
      let totalDiasQueZerou = 0;

      // Build daily history for sparkline and compute metrics
      // Ensure we only include valid working dates in calculations
      const dailyHistory: { d: string; dayLabel: string; sales: number; isZero: number; diasQueZerouAcumulado: number }[] = [];
      
      const sortedDatesList = [...daysList].sort();
      let runningZeroDays = 0;

      sortedDatesList.forEach(d => {
        const isWorkingDay = validWorkingDates.has(d);
        if (!isWorkingDay) return; // Restrição: Aplicar fn_FiltroDiaUtil()

        const dateObj = new Date(d + 'T00:00:00');
        const dayOfWeek = dateObj.getDay();
        const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
        const dayLabel = `${d.substring(8, 10)} - ${weekdays[dayOfWeek]}`;

        const daySales = salesByDate[d] || 0;
        const isZero = daySales === 0 ? 1 : 0;

        if (isZero === 1) {
          runningZeroDays++;
          totalDiasQueZerou++;
        } else {
          totalDiasComVenda++;
        }

        dailyHistory.push({
          d,
          dayLabel,
          sales: daySales,
          isZero,
          diasQueZerouAcumulado: runningZeroDays
        });
      });

      return {
        id: v.matricula,
        vendedor: v.consultor,
        canal: v.canal,
        cidade: v.cidade_vendedor || v.cidade, // Mapeamento Visual: Cidade: cidade_vendedor
        gerencia: v.gerente,
        gerente: v.gerente,
        coordenacao: v.coordenacao,
        meta: 0,
        totalVendas: totalVendasPeriodo,
        projecao: projections,
        diasComVenda: totalDiasComVenda,
        diasSemVenda: totalDiasQueZerou,
        dailyHistory,
        isAtivo: (v.situacao || '').trim().toUpperCase() === 'ATIVO',
        status: v.situacao,
      };
    });
  }, [dados, listQuadroGeral, desempenhoIndividualVisao, filteredData, diasUteisDecorridos, daysList]);

  // ---- Bloco 6: Produtividade Diária Detalhada (Unified Matrix) ----
  const matrixData = useMemo(() => {
    // Gather matching sellers
    let baseSellers = listQuadroGeral;

    // Apply matrix local search query
    if (matrizSearch.trim() !== '') {
      baseSellers = baseSellers.filter(v =>
        v.consultor.toLowerCase().includes(matrizSearch.toLowerCase())
      );
    }

    // Days in current selected date scope
    const cols = daysList.map(d => {
      const dateObj = new Date(d + 'T00:00:00');
      const dayOfWeek = dateObj.getDay(); // 0 = Dom, 6 = Sáb
      const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
      const weekDayLabel = weekdays[dayOfWeek];
      const isSunday = dayOfWeek === 0;
      const isSaturday = dayOfWeek === 6;
      const isHolidayDay = isHoliday(d);

      return {
        raw: d,
        display: d.substring(8, 10), // e.g. "01"
        weekDayLabel,                // e.g. "Seg"
        isSunday,
        isSaturday,
        isHoliday: isHolidayDay,
      };
    });

    if (matrizVisao === 'vendedor') {
      const rows: any[] = [];
      
      baseSellers.forEach(v => {
        const servicesList = ['FTTH', 'FWA', '5G', 'RENOVAÇÃO'];
        
        // Find total sales of this vendor to render first
        const totalServerData = filteredProduction
          .filter(p => p.matricula === v.matricula)
          .reduce((sum, item) => sum + item.total_vendas, 0);

        servicesList.forEach((serv, servIdx) => {
          const rowKey = `${v.matricula}-${serv}`;
          
          // Calculate daily sales for this service
          const dailyValues: { [key: string]: number } = {};
          cols.forEach(col => {
            const sum = filteredProduction
              .filter(p => p.matricula === v.matricula && p.data === col.raw && (
                serv === 'FTTH' ? p.servico === 'INTERNET' : p.servico === serv
              ))
              .reduce((s, item) => s + item.total_vendas, 0);
            dailyValues[col.raw] = sum;
          });

          const totalServico = Object.values(dailyValues).reduce((a, b) => a + b, 0);

          rows.push({
            rowKey,
            vendedorId: v.matricula,
            vendedorNome: v.consultor,
            canal: v.canal,
            servico: serv,
            dailyValues,
            totalServico,
            totalServerData,
            isFirstRowForServerData: servIdx === 0,
            serviceRowsCount: servicesList.length,
          });
        });
      });

      return { cols, rows };
    } else {
      // Grouping by Gerência, Coordenação or Cidade
      // Hide Canal column as per rule
      const rows: any[] = [];
      const groupsMap: { [key: string]: ServerData[] } = {};

      baseSellers.forEach(v => {
        let key = '';
        if (matrizVisao === 'gerencia') key = v.gerente;
        else if (matrizVisao === 'coordenacao') key = v.coordenacao;
        else key = v.cidade_vendedor || v.cidade || "";

        if (!groupsMap[key]) groupsMap[key] = [];
        groupsMap[key].push(v);
      });

      Object.entries(groupsMap).forEach(([groupName, gSellers]) => {
        const servicesList = ['FTTH', 'FWA', '5G', 'RENOVAÇÃO'];
        const gSellerIds = new Set(gSellers.map(s => s.matricula));
        
        const totalGrupo = filteredProduction
          .filter(p => gSellerIds.has(p.matricula))
          .reduce((sum, item) => sum + item.total_vendas, 0);

        servicesList.forEach((serv, servIdx) => {
          const rowKey = `${groupName}-${serv}`;
          
          const dailyValues: { [key: string]: number } = {};
          cols.forEach(col => {
            const sum = filteredProduction
              .filter(p => gSellerIds.has(p.matricula) && p.data === col.raw && (
                serv === 'FTTH' ? p.servico === 'INTERNET' : p.servico === serv
              ))
              .reduce((s, item) => s + item.total_vendas, 0);
            dailyValues[col.raw] = sum;
          });

          const totalServico = Object.values(dailyValues).reduce((a, b) => a + b, 0);

          rows.push({
            rowKey,
            vendedorId: '',
            vendedorNome: groupName, 
            canal: '', 
            servico: serv,
            dailyValues,
            totalServico,
            totalServerData: totalGrupo,
            isFirstRowForServerData: servIdx === 0,
            serviceRowsCount: servicesList.length,
          });
        });
      });

      return { cols, rows };
    }
  }, [listQuadroGeral, filteredProduction, daysList, matrizVisao, matrizSearch]);

  const handleCellHover = (e: React.MouseEvent, row: any, day: string, value: number) => {
    if (value === 0) {
      setHoveredCell(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const parentContainer = e.currentTarget.closest('.relative');
    const parentRect = parentContainer ? parentContainer.getBoundingClientRect() : { left: 0, top: 0, width: 800 };
    setHoveredCell({
      rowKey: row.rowKey,
      day,
      value,
      service: row.servico,
      vendedorId: row.vendedorId,
      x: rect.left - parentRect.left + (rect.width / 2),
      y: rect.top - parentRect.top,
      parentWidth: parentRect.width,
    });
  };

  // Dynamic indicator breakdown calculator for any Cell hover Tooltip in Bloco 6 based on filteredProduction!
  const hoveredCellBreakdown = useMemo(() => {
    if (!hoveredCell) return null;
    const { vendedorId, day, service } = hoveredCell;
    const isGroup = sellerIdIsEmpty(vendedorId);

    // Filter production items using filteredProduction to respect the top filters!
    let items = filteredProduction.filter(it => it.data === day);
    if (!isGroup) {
      items = items.filter(it => it.matricula === Number(vendedorId));
    } else {
      // If group, grab cohort according to group selected
      const grpId = hoveredCell.rowKey.split('-')[0];
      items = items.filter(it => {
        if (matrizVisao === 'gerencia') return it.gerente === grpId;
        if (matrizVisao === 'coordenacao') return it.coordenacao === grpId;
        return (it.cidade_vendedor || it.cidade || '') === grpId;
      });
    }

    // Filter by Row's specific Service (map displays name 'FTTH' internally to 'INTERNET')
    const matchedService = service === 'FTTH' ? 'INTERNET' : service;
    items = items.filter(it => it.servico === matchedService);

    // Dynamically calculate and sum the indicators present in the filtered items
    const indicatorCounts: { [key: string]: number } = {};
    items.forEach(it => {
      const indName = it.indicador || 'Sem Indicador';
      indicatorCounts[indName] = (indicatorCounts[indName] || 0) + it.total_vendas;
    });

    return Object.entries(indicatorCounts).map(([label, count]) => ({
      label,
      count,
    }));
  }, [hoveredCell, matrizVisao, filteredProduction]);

  function sellerIdIsEmpty(id: string | number) {
    return id === '';
  }

  // ---- Bloco 7: PDU (Active HC) ----
  // Line 1: Services name text generator matching filters.servico
  const pduTitleLine1 = useMemo(() => {
    const sNames = filters.servico.map(s => s === 'INTERNET' ? 'FTTH' : s);
    const textJoined = sNames.length > 0 ? sNames.join(' + ') : 'FTTH + FWA + RENOVAÇÃO';
    return `Serviços: ${textJoined} > status: ${filters.status_venda}`;
  }, [filters.servico, filters.status_venda]);

  // Line 2: Indicators names text generator matching []
  const pduTitleLine2 = useMemo(() => {
    return `Indicadores: Todos`;
  }, []);

  // Cumulative PDU logic (Soma de hoje + anteriores)
  const pduAcumuladaData = useMemo(() => {
    // 1. Pega o Total de HC Ativo com base nos filtros atuais
    const totalHC = fn_Total_HC_Ativos(filteredProduction);
    
    let cumulativeSales = 0;
    let cumulativeDays = 0;

    return daysList.map(dateStr => {
      // Verifica se a data do laço é um dia útil
      const isBusinessDay = getBusinessDaysCount(dateStr, dateStr, filters.feriado === 'Não') === 1;
      if (isBusinessDay) {
        cumulativeDays += 1; // 2. Acumula os dias úteis passados
      }

      // 3. Pega as vendas feitas APENAS naquele dia
      const dailySum = filteredProduction
        .filter(p => p.data === dateStr)
        .reduce((sum, item) => sum + (item.total_vendas || 0), 0);
      
      // Acumula as vendas (vendas de hoje + anteriores)
      cumulativeSales += dailySum;

      let pduValue = 0;
      if (cumulativeDays > 0 && totalHC > 0) {
        // 4. Aplica a fórmula final: (Vendas Acumuladas / Dias Úteis Passados) / Total HC
        pduValue = (cumulativeSales / cumulativeDays) / totalHC;
      }

      return {
        // Removemos o substring e trocamos os espaços para ficar exatamente "01-seg"
        name: formatPortugueseDate(dateStr).replace(' - ', '-').toLowerCase(),
        "PDU Acumulada": Number(pduValue.toFixed(2)),
        "Produção Diária": dailySum,
      };
    });
  }, [daysList, filteredProduction, filters.feriado]);

  // Dynamic calculation for current filtered month indicators and volume
  const currentCombo1Count = useMemo(() => {
    return filteredProduction
      .filter(item => item.indicador === 'Combo 1')
      .reduce((sum, item) => sum + item.total_vendas, 0);
  }, [filteredProduction]);

  const currentRenovacoesCount = useMemo(() => {
    return filteredProduction
      .filter(item => item.indicador === 'Renovação' && item.status_venda?.toUpperCase() === 'EFETIVADO')
      .reduce((sum, item) => sum + item.total_vendas, 0);
  }, [filteredProduction]);

  const currentTotalVolume = useMemo(() => {
    return totalizers.ftthCount + totalizers.fwaCount + totalizers.chipsCount + totalizers.renovacoesCount;
  }, [totalizers]);

  // Base exclusiva para o Gráfico Mensal: Ignora a data inicial para puxar o histórico,
  // mas respeita a data final para que o gráfico termine no mês que você está analisando.
  const producaoHistoricaMensal = useMemo(() => {
    const filtrosHistorico = {
      ...filters,
      dataInicial: '2000-01-01', // Data antiga para furar o filtro inicial
      dataFinal: filters.dataFinal // Trava no mês final selecionado
    };
    return getFilteredData(dados, filtrosHistorico, crossFilters);
  }, [dados, filters, crossFilters]);

  // Static closed months comparison with MoM indicators and dynamic current month (Jun/2026)
   
  const pduMensalFechadoData = useMemo(() => {
    const groupedByMonth: { [month: string]: any[] } = {};
    
    producaoHistoricaMensal.forEach(item => {
      const monthStr = item.data ? String(item.data).substring(0, 7) : '';
      if (!monthStr) return;
      if (!groupedByMonth[monthStr]) {
        groupedByMonth[monthStr] = [];
      }
      groupedByMonth[monthStr].push(item);
    });

    const monthsArr = Object.keys(groupedByMonth).sort().map(monthKey => {
      const monthData = groupedByMonth[monthKey];
      
      // 1. Descobre a DATA MÁXIMA daquele mês específico (o "retrato" do final do período)
      // Se for mês fechado, será dia 30/31. Se for mês atual, será o último dia com dados (ex: dia 07).
      const sortedDates = Array.from(new Set(monthData.map(d => String(d.data)))).sort();
      const maxDateInMonth = sortedDates[sortedDates.length - 1];
      
      // 2. Isola APENAS os registros que aconteceram nesse último dia exato
      const dataOnMaxDate = monthData.filter(item => String(item.data) === maxDateInMonth);
      
      // 3. Aplica a EXATA regra do Bloco 1: Conta HCs únicos ATIVOS apenas na foto desse dia
      const validHcs = new Set<string>();
      dataOnMaxDate.forEach(item => {
        const sit = (item.situacao || '').trim().toUpperCase();
        if (sit === 'ATIVO' || sit === 'ATIVOS' || sit === 'ACTIVE') {
          const doc = item.documento_hc ? String(item.documento_hc) : `CPF-${item.matricula}`;
          validHcs.add(doc);
        }
      });

      // 4. Calcula a produção do mês APENAS para os HCs que estavam ativos na foto final
      const validMonthData = monthData.filter(item => {
        const doc = item.documento_hc ? String(item.documento_hc) : `CPF-${item.matricula}`;
        return validHcs.has(doc);
      });
      
      const ftth = validMonthData.filter(i => (i.servico || '').toUpperCase() === 'INTERNET').reduce((sum, i) => sum + (i.total_vendas || 0), 0);
      const fwa = validMonthData.filter(i => (i.servico || '').toUpperCase() === 'FWA').reduce((sum, i) => sum + (i.total_vendas || 0), 0);
      const chips = validMonthData.filter(i => (i.servico || '').toUpperCase() === '5G').reduce((sum, i) => sum + (i.total_vendas || 0), 0);
      const renov = validMonthData.filter(i => ['RENOVAÇÃO', 'RENOVACAO'].includes((i.servico || '').toUpperCase())).reduce((sum, i) => sum + (i.total_vendas || 0), 0);
      
      const hc = validHcs.size; // Total exato de HC no último retrato do mês
      
      const minDate = sortedDates[0];
      const dias = getBusinessDaysCount(minDate, maxDateInMonth, filters.feriado === 'Não');
      
      const [year, month] = monthKey.split('-');
      const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      const monthName = monthNames[parseInt(month, 10) - 1] + ' - ' + year;

      return {
        name: monthName,
        FTTH: ftth,
        FWA: fwa,
        '5G': chips,
        RENOVAÇÃO: renov,
        hc: hc > 0 ? hc : 1,
        dias: dias > 0 ? dias : 1,
        variationClass: 'text-indigo-600',
        variation: ''
      };
    });

    // Mantém a trava dos últimos 12 meses
    const ultimos12Meses = monthsArr.slice(-12);

    const getFilteredVolume = (data: { FTTH: number; FWA: number; '5G': number; RENOVAÇÃO: number }) => {
      let sum = 0;
      const isInternetSelected = !filters.servico || filters.servico.length === 0 || filters.servico.includes('INTERNET');
      const isFwaSelected = !filters.servico || filters.servico.length === 0 || filters.servico.includes('FWA');
      const is5gSelected = !filters.servico || filters.servico.length === 0 || filters.servico.includes('5G');
      const isRenovacaoSelected = !filters.servico || filters.servico.length === 0 || filters.servico.includes('RENOVAÇÃO');

      if (isInternetSelected) sum += data.FTTH;
      if (isFwaSelected) sum += data.FWA;
      if (is5gSelected) sum += data['5G'];
      if (isRenovacaoSelected) sum += data.RENOVAÇÃO;
      
      return sum;
    };

    return ultimos12Meses.map(m => {
      const volume = getFilteredVolume(m);
      const pdu = (volume / m.hc) / m.dias;
      
      return {
        ...m,
        volume: volume,
        pdu: Number(pdu.toFixed(2))
      };
    });
  }, [filters.servico, filteredProduction, filters.feriado]);


  // ---- Click Handlers for Interactive Cross Filtering ----
  const handleVendedorClick = (vId: string | number) => {
    const numId = Number(vId);
    setCrossFilters(prev => ({
      ...prev,
      vendedorId: prev.vendedorId === numId ? null : numId, // toggle
    }));
  };

  const handleGerenciaClick = (ger: string) => {
    setCrossFilters(prev => ({
      ...prev,
      gerencia: prev.gerencia === ger ? null : ger,
    }));
  };

  const handleCoordenacaoClick = (coord: string) => {
    setCrossFilters(prev => ({
      ...prev,
      coordenacao: prev.coordenacao === coord ? null : coord,
    }));
  };

  const handleCidadeClick = (cid: string) => {
    setCrossFilters(prev => ({
      ...prev,
      cidade: prev.cidade === cid ? null : cid,
    }));
  };

  return (
    <div className="space-y-4">
      {/* ----------------- BLOCo 1: Total Quadro de HC (Restructured as a custom light banner card) ----------------- */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm animate-in fade-in slide-in-from-top-4 duration-300">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-2 mb-2.5">
          <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-2">
            <h3 className="font-display font-bold text-xs text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-teal-600"></span>
              Total Quadro de HC
            </h3>
            <span className="text-[10px] text-slate-400">
              | Reflete a data máxima do filtro final
            </span>
          </div>
          <div className="flex items-center">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-amber-200 text-amber-700 bg-amber-50 text-[9px] uppercase font-bold tracking-wider font-mono">
              <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></span>
              REF: {dataMaximaFormatted}
            </span>
          </div>
        </div>

        <div className="flex overflow-x-auto pb-2 -mb-1 gap-2.5 scrollbar-thin scrollbar-thumb-slate-200">
          {/* QUADRO GERAL */}
          <div className="bg-slate-50 border border-slate-200/60 rounded-lg py-1.5 px-3.5 flex items-center justify-between h-11 min-w-[145px] flex-1 shrink-0 transition-all hover:bg-slate-100/50 hover:border-slate-300">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block font-sans truncate mr-1">
              Quadro Geral
            </span>
            <p className="font-mono text-lg font-extrabold text-amber-600 leading-none">
              {statsQuadroGeral.total}
            </p>
          </div>

          {/* DYNAMIC SITUATIONS */}
          {statsQuadroGeral.items.map((item) => {
            const isAtivos = item.label === 'Ativos';
            const valColor = isAtivos ? 'text-emerald-600' : 'text-slate-850';
            const pctColor = isAtivos ? 'text-emerald-600' : 'text-slate-450';
            
            return (
              <div 
                key={item.id} 
                className="bg-slate-50 border border-slate-200/60 rounded-lg py-1.5 px-3.5 flex items-center justify-between h-11 min-w-[145px] flex-1 shrink-0 transition-all hover:bg-slate-100/50 hover:border-slate-300"
              >
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block font-sans truncate mr-1" title={item.label}>
                  {item.label}
                </span>
                <div className="flex items-baseline gap-1 leading-none shrink-0">
                  <span className={`font-mono text-lg font-extrabold ${valColor}`}>
                    {item.count}
                  </span>
                  <span className={`text-[9px] font-bold font-mono ${pctColor}`}>
                    {item.pct}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ----------------- BLOCo 2: Totalizadores de Produção (Spanning full-width beneath the dark metrics) ----------------- */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-2.5 border-b border-slate-100 pb-1.5">
          <h3 className="font-display font-bold text-xs text-slate-800 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-teal-600" />
            Totalizadores de Produção (Entregas do Período)
          </h3>
          <span className="text-[9px] text-slate-400 font-normal">
            Status sob análise: {filters.status_venda}
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {/* FTTH */}
          <div className={`border py-2 px-3 rounded-lg transition-all cursor-pointer ${
            crossFilters.servico === 'INTERNET'
              ? 'bg-indigo-100 border-indigo-400 shadow-xs'
              : 'bg-indigo-50/50 hover:bg-indigo-50 border-indigo-100'
          }`}
               onClick={() => setCrossFilters(p => ({ ...p, servico: p.servico === 'INTERNET' ? null : 'INTERNET' }))}>
            <span className="block text-[10px] font-bold text-indigo-700 uppercase tracking-tight">FTTH</span>
            <p className="font-mono text-xl font-bold text-indigo-950 mt-0.5">{totalizers.ftthCount}</p>
            <span className="text-[9px] text-indigo-550 mt-0.5 block">Status: {filters.status_venda}</span>
          </div>

          {/* FWA */}
          <div className={`border py-2 px-3 rounded-lg transition-all cursor-pointer ${
            crossFilters.servico === 'FWA'
              ? 'bg-sky-100 border-sky-400 shadow-xs'
              : 'bg-sky-50/50 hover:bg-sky-50 border-sky-100'
          }`}
               onClick={() => setCrossFilters(p => ({ ...p, servico: p.servico === 'FWA' ? null : 'FWA' }))}>
            <span className="block text-[10px] font-bold text-sky-700 uppercase tracking-tight">FWA</span>
            <p className="font-mono text-xl font-bold text-sky-900 mt-0.5">{totalizers.fwaCount}</p>
            <span className="text-[9px] text-sky-550 mt-0.5 block">Status: {filters.status_venda}</span>
          </div>

          {/* chips 5G */}
          <div className={`border py-2 px-3 rounded-lg transition-all cursor-pointer ${
            crossFilters.servico === '5G'
              ? 'bg-emerald-100 border-emerald-400 shadow-xs'
              : 'bg-emerald-50/50 hover:bg-emerald-55 border-emerald-100'
          }`}
               onClick={() => setCrossFilters(p => ({ ...p, servico: p.servico === '5G' ? null : '5G' }))}>
            <span className="block text-[10px] font-bold text-emerald-700 uppercase tracking-tight">Chips 5G</span>
            <p className="font-mono text-xl font-bold text-emerald-950 mt-0.5">{totalizers.chipsCount}</p>
            <span className="text-[9px] text-emerald-600 mt-0.5 block">Status: Ativado/Efetivado</span>
          </div>

          {/* Renovação */}
          <div className={`border py-2 px-3 rounded-lg transition-all cursor-pointer ${
            crossFilters.servico === 'RENOVAÇÃO'
              ? 'bg-amber-100 border-amber-400 shadow-xs'
              : 'bg-amber-50/50 hover:bg-amber-50 border-amber-100'
          }`}
               onClick={() => setCrossFilters(p => ({ ...p, servico: p.servico === 'RENOVAÇÃO' ? null : 'RENOVAÇÃO' }))}>
            <span className="block text-[10px] font-bold text-amber-800 uppercase tracking-tight">Renovações</span>
            <p className="font-mono text-xl font-bold text-amber-900 mt-0.5">{totalizers.renovacoesCount}</p>
            <span className="text-[9px] text-amber-650 mt-0.5 block">Status: Efetivada</span>
          </div>
        </div>

        <div className="mt-3 bg-slate-50 p-2 rounded-lg border border-slate-100 text-[10px] text-slate-500 flex items-start gap-1">
          <span className="text-teal-600 font-semibold mr-1 shrink-0">💡 DICA:</span>
          <span>Você pode clicar em qualquer cartão acima para filtrar os gráficos e tabelas de forma bidirecional.</span>
        </div>
      </div>

      {/* ----------------- BLOCO 3: ZERO HC COMBINATION CHART ----------------- */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-4 border-b border-slate-100 pb-2 gap-2">
          <div>
            <h3 className="font-display font-bold text-sm text-slate-800 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-400"></span>
              Bloco 3: Quantidade de HC Zerado por Dia (Ativos vs. Sem Vendas)
            </h3>
            <p className="text-[11px] text-slate-400">Total de Headcount Ativo sobreposto pela quantidade de vendedores que não realizaram nenhuma produção.</p>
          </div>

          {/* 🚀 OS BOTÕES DO FILTRO AGORA FICAM AQUI DENTRO DO BLOCO 3 🚀 */}
          <div className="flex flex-col justify-between self-start md:self-end min-w-[150px]">
            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide font-sans leading-none md:text-right mb-0.5">
              Considerar Feriado?
            </span>
            <div className="grid grid-cols-3 gap-0.5 bg-slate-200/50 p-0.5 rounded mt-0.5 h-[1.625rem] items-center">
              {(['Todos', 'Sim', 'Não'] as const).map(opcao => (
                <button
                  key={opcao}
                  type="button"
                  onClick={() => setBloco3Feriado(opcao)}
                  className={`py-0.5 px-2 text-[9px] rounded font-medium transition-all cursor-pointer truncate ${
                    bloco3Feriado === opcao
                      ? 'bg-white text-teal-650 shadow-xs font-semibold'
                      : 'text-slate-550 hover:text-slate-705'
                  }`}
                >
                  {opcao}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={diagramCombinationData} margin={{ top: 25, right: 30, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis 
                dataKey="name" 
                height={60} /* Aumenta um pouco a altura para caber o texto inclinado */
                interval={0} 
                angle={-45} /* Inclina o texto em 45 graus */
                textAnchor="end" /* Alinha o final do texto com a linha do eixo */
                tick={{ fontSize: 10, fill: '#334155', fontWeight: 600 }} 
                axisLine={{ stroke: '#e2e8f0' }} 
                tickLine={false} 
              />
                            
              {/* Left YAxis bounds the bar heights shown. Total HCs go up to dataMax + 4 */}
              <YAxis 
                yAxisId="left" 
                domain={[0, 'dataMax + 4']} 
                hide={true} 
              />
              
              {/* Right YAxis handles line percentages. Shifting domain down using a negative value keeps the line floats in the upper area */}
              <YAxis 
                yAxisId="right" 
                orientation="right" 
                domain={[-120, 100]}
                hide={true} 
              />
              
              <ChartTooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="bg-white p-3 border border-slate-200 rounded-lg shadow-xl text-xs font-sans">
                        <p className="font-bold text-slate-800 mb-1.5">{data.name}</p>
                        <p className="text-slate-600 flex justify-between gap-4"><span>👥 HC Ativo:</span> <strong className="font-mono">{data.ativos}</strong></p>
                        <p className="text-red-700 flex justify-between gap-4"><span>❌ Zerados Hoje:</span> <strong className="font-mono">{data.zerados}</strong></p>
                        <p className="text-[#f2994a] font-semibold border-t border-slate-100 pt-1 mt-1 flex justify-between">
                          <span>📊 % Ociosidade:</span> <span className="font-mono">{data.pctZerado}%</span>
                        </p>
                      </div>
                    );
                  }
                  return null;
                }}
              />

              {/* Stacked Bars representing the Total HeadCount split into (Zerados + AtivosRestantes) */}
              <Bar yAxisId="left" dataKey="zerados" stackId="hcStack" name="HC's Zerados" fill="#ff7a45" barSize={34} radius={[0, 0, 0, 0]}>
                <LabelList 
                  dataKey="zerados" 
                  position="inside" 
                  formatter={(val: any) => (Number(val) > 0 ? val : '')}
                  style={{ fill: '#ffffff', fontSize: '9px', fontWeight: 'bold' }} 
                />
              </Bar>
              <Bar yAxisId="left" dataKey="ativosRestantes" stackId="hcStack" name="HC's Ativos" fill="#cbd5e1" barSize={34} radius={[4, 4, 0, 0]}>
                {/* Shows total Active HCs at the crest of the stacked bars */}
                <LabelList 
                  dataKey="ativos" 
                  position="top" 
                  style={{ fill: '#475569', fontSize: '9px', fontWeight: 'bold', paddingBottom: 4 }} 
                />
              </Bar>

              {/* Float line showing percentage of idle workers at the upper part of the chart */}
              <Line 
                yAxisId="right" 
                type="monotone" 
                dataKey="pctZerado" 
                name="% QUE ZEROU" 
                stroke="#f2994a" 
                strokeWidth={1.5} 
                dot={{ r: 3, fill: '#f2994a', strokeWidth: 1 }} 
                activeDot={{ r: 5 }}
              >
                <LabelList 
                  dataKey="pctZerado" 
                  position="top" 
                  formatter={(val: any) => (val != null ? `${String(val).replace('.', ',')}%` : '')}
                  style={{ fill: '#f2994a', fontSize: '10px', fontWeight: 'bold', paddingBottom: 4 }} 
                />
              </Line>
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ----------------- BLOCO 4: HIERARCHY DESEMPENHO (GERENCIA > COORDENACAO > CIDADE) ----------------- */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm relative">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-4 border-b border-slate-100 pb-3 gap-4">
          <div className="flex-1">
            <h3 className="font-display font-bold text-sm text-slate-800 flex items-center gap-2 mb-1.5">
              <Building className="w-4 h-4 text-teal-600" />
              Bloco 4: Desempenho Regional por Hierarquia
            </h3>
            <div className="inline-flex items-center gap-1.5 bg-amber-50/40 border border-amber-100 rounded-full px-3 py-1 text-[11px] text-amber-800 font-normal mt-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"></span>
              <Info className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>
                Dados referentes a: <strong className="text-amber-950 font-semibold bg-amber-100 px-1.5 py-0.5 rounded-md mx-0.5 tracking-normal font-mono">{dataMaximaFormatted}</strong>. Passe o mouse sobre a linha para ver gráfico diário.
              </span>
            </div>
          </div>

          <div className="flex bg-slate-100 p-1 rounded-lg gap-1 border border-slate-200/55 self-start md:self-auto">
            {(['gerencia', 'coordenacao', 'cidade'] as const).map(opcao => (
              <button
                key={opcao}
                type="button"
                onClick={() => setHierarquiaVisao(opcao)}
                className={`py-1 px-3 text-xs rounded-md font-medium transition-all uppercase tracking-tight cursor-pointer ${
                  hierarquiaVisao === opcao
                    ? 'bg-white text-teal-600 shadow-xs font-semibold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {opcao === 'gerencia' ? 'Gerência' : opcao === 'coordenacao' ? 'Coordenação' : 'Cidade'}
              </button>
            ))}
          </div>
        </div>

        <div className={`overflow-auto max-h-[380px] border border-slate-200/60 rounded-lg ${regionalData.length <= 4 ? 'min-h-[260px]' : ''}`}>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <th className="p-3 tracking-wider sticky top-0 left-0 bg-slate-50 z-10 w-44 min-w-[176px] max-w-[176px] border-r border-slate-200 shadow-[inset_-1px_0_0_#e2e8f0]">
                  {hierarquiaVisao === 'gerencia' ? 'Gerência' : hierarquiaVisao === 'coordenacao' ? 'Coordenação' : 'Cidade'}
                </th>
                <th className="p-3 text-center tracking-wider sticky top-0 bg-slate-50 z-5">Total HC Ativo</th>
                <th className="p-3 text-center tracking-wider sticky top-0 bg-slate-50 z-5">QTD. HC Vendeu</th>
                <th className="p-3 text-center tracking-wider sticky top-0 bg-slate-50 z-5">% QTD. HC Vendeu</th>
                <th className="p-3 text-center tracking-wider text-red-700 sticky top-0 bg-slate-50 z-5">Total HC que Zerou</th>
                <th className="p-3 text-center tracking-wider text-red-700 sticky top-0 bg-slate-50 z-5">% HC que Zerou</th>
                <th className="p-3 text-center tracking-wider sticky top-0 bg-slate-50 z-5">Comparativo D-1</th>
                <th className="p-3 text-center tracking-wider sticky top-0 bg-slate-50 z-5">Obs.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {regionalData.map((row, idx) => {
                const isSelected = 
                  (hierarquiaVisao === 'gerencia' && crossFilters.gerencia === row.col1Name) ||
                  (hierarquiaVisao === 'coordenacao' && crossFilters.coordenacao === row.col1Name) ||
                  (hierarquiaVisao === 'cidade' && crossFilters.cidade === row.col1Name);

                return (
                  <tr
                    key={row.id}
                    className={`transition-colors group cursor-pointer ${
                      isSelected
                        ? 'bg-teal-50/40 border-l-2 border-l-teal-600 font-medium hover:bg-teal-50/50'
                        : 'hover:bg-slate-50/80'
                    }`}
                    onClick={() => {
                      if (hierarquiaVisao === 'gerencia') handleGerenciaClick(row.col1Name);
                      else if (hierarquiaVisao === 'coordenacao') handleCoordenacaoClick(row.col1Name);
                      else handleCidadeClick(row.col1Name);
                    }}
                  >
                    <td className={`p-3 font-semibold text-slate-900 sticky left-0 z-5 w-44 min-w-[176px] max-w-[176px] border-r border-slate-200 shadow-[inset_-1px_0_0_#e2e8f0] ${
                      isSelected ? 'bg-teal-50/80' : 'bg-white group-hover:bg-slate-50'
                    }`}>
                      <div className="flex items-center gap-1.5 capitalize overflow-hidden">
                        <span className={`w-1.5 h-1.5 rounded-full transition-colors shrink-0 ${
                          isSelected ? 'bg-teal-600 scale-125' : 'bg-teal-400 group-hover:bg-teal-600'
                        }`}></span>
                        <span className={`truncate ${isSelected ? 'text-teal-700 font-bold' : ''}`} title={row.col1Name}>
                          {row.col1Name}
                        </span>
                        {isSelected && (
                          <span className="inline-flex items-center justify-center bg-teal-100 text-teal-800 text-[10px] font-extrabold px-1.5 py-0.5 rounded-lg uppercase tracking-wider scale-95 origin-left shrink-0">
                            Filtrado
                          </span>
                        )}
                      </div>
                    </td>
                  <td className="p-3 text-center font-mono">{row.totalAtivo}</td>
                  <td className="p-3 text-center font-mono">{row.totalVenderam}</td>
                  <td className="p-3 text-center font-mono">{row.pctVendeu}%</td>
                  
                  {/* Highlight for Zero sales as per rule: Destaque Visual */}
                  <td className="p-3 text-center font-mono font-bold bg-rose-50/40 text-red-700">
                    {row.totalZerado}
                  </td>
                  <td className="p-3 text-center font-mono font-bold bg-rose-50/40 text-red-700">
                    {row.pctZerado}%
                  </td>

                  {/* D-1 Comparison Arrow indicator */}
                  <td className="p-3 text-center font-mono">
                    <div className="flex items-center justify-center gap-1.5">
                      {row.countZeradoD0 < row.countZeradoD1 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded" title={`Melhorou em ${row.countZeradoD1 - row.countZeradoD0} HC (vendedores que não venderam: de ${row.countZeradoD1} para ${row.countZeradoD0})`}>
                          <TrendingDown className="w-3.5 h-3.5" />
                          <span>-{row.countZeradoD1 - row.countZeradoD0}</span>
                        </span>
                      ) : row.countZeradoD0 > row.countZeradoD1 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded" title={`Piorou em ${row.countZeradoD0 - row.countZeradoD1} HC (vendedores que não venderam: de ${row.countZeradoD1} para ${row.countZeradoD0})`}>
                          <TrendingUp className="w-3.5 h-3.5" />
                          <span>+{row.countZeradoD0 - row.countZeradoD1}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded" title="Estável (sem alteração na quantidade de vendedores zerados)">
                          <MinusCircle className="w-3.5 h-3.5" />
                          <span>0</span>
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Obs. Column with the Eye icon triggering the tooltip on hover */}
                  <td 
                    className="p-3 text-center relative"
                    onMouseEnter={() => setHoveredRowId(row.id)}
                    onMouseLeave={() => setHoveredRowId(null)}
                    onClick={(e) => e.stopPropagation()} // Prevent row click event when interacting with eye icon
                  >
                    <div className="flex items-center justify-center">
                      <span className="p-1 px-2 rounded-md hover:bg-slate-100 transition-all text-slate-400 hover:text-teal-600 cursor-help">
                        <Eye className="w-4 h-4 shrink-0" />
                      </span>
                    </div>

                    {/* RENDER CUSTOM SPARKLINES TOOLTIP OVERLAY ON EYE HOVER AS SPECIFIED */}
                    {hoveredRowId === row.id && (
                      <div className={`absolute right-full mr-2 z-50 bg-white border border-slate-200 p-4 rounded-xl shadow-2xl w-[420px] custom-tooltip-shadow pointer-events-none animate-in duration-150 ${
                        idx < 2 ? 'top-0 slide-in-from-top-2' : 'bottom-0 slide-in-from-bottom-2'
                      }`}>
                        <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-2.5">Ociosidade (HC Zerado): {row.col1Name}</p>
                        <div className="h-36 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            {/* Ajustado para LineChart e corrigido o padding das bordas igual ao Bloco 5 */}
                            <LineChart data={row.dailyHistory} margin={{ top: 15, right: 15, left: -10, bottom: 15 }}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                              <XAxis 
                                dataKey="dayLabel" 
                                padding={{ left: 15, right: 10 }}
                                tick={{ fontSize: 9, fill: '#334155', fontWeight: 600 }}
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
                              <Line type="monotone" 
                              dataKey="zerados" 
                              stroke="#ef4444" 
                              strokeWidth={2} 
                              // dot={{ r: 3.5, fill: '#ef4444' }} 
                              // activeDot={{ r: 5 }}
                              dot={false}
                              activeDot={false}
                              >
                                <LabelList 
                                  dataKey="zerados" 
                                  position="top" 
                                  style={{ fill: '#dc2626', fontSize: '9px', fontWeight: 'bold' }} 
                                />
                              </Line>
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                        <p className="text-[9px] text-slate-400 mt-2 text-center">Dias do período selecionado (Trend diária)</p>
                      </div>
                    )}
                  </td>
                </tr>
              )})}
            </tbody>
          </table>
        </div>
      </div>

      {/* ----------------- BLOCO 5: INDIVIDUAL DESEMPENHO & OCIOSIDADE ----------------- */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        
        {/* Context Top Information Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5 border-b border-slate-100 pb-4">
          <div className="space-y-1.5 flex-1">
            <h3 className="font-display font-bold text-sm text-slate-800 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded bg-emerald-500"></span>
              Bloco 5: Desempenho Individual & Análise de Ociosidade
            </h3>
            {/* Dynamic period indicator and description */}
            <div className="inline-flex items-center gap-1.5 bg-amber-50/40 border border-amber-100 rounded-full px-3 py-1 text-[11px] text-amber-800 font-normal mt-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"></span>
              <Info className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>
                {desempenhoIndividualVisao === 'Desempenho' ? (
                  <>
                    Dados referentes a: <strong className="text-amber-950 font-semibold bg-amber-100 px-1.5 py-0.5 rounded-md mx-0.5 tracking-normal font-mono">{filters.dataInicial.split('-').reverse().join('/')} a {filters.dataFinal.split('-').reverse().join('/')}</strong>.
                  </>
                ) : (
                  <>
                    Dados referentes a: <strong className="text-amber-950 font-semibold bg-amber-100 px-1.5 py-0.5 rounded-md mx-0.5 tracking-normal font-mono">{filters.dataFinal.split('-').reverse().join('/')}</strong>.
                  </>
                )}
              </span>
            </div>
          </div>

          {/* View Toggler for Bloco 5 */}
          <div className="flex bg-slate-100 p-1 rounded-lg gap-1 border border-slate-200/55 self-start md:self-auto">
            {(['Zerando Hoje', 'Desempenho'] as const).map(opcao => (
              <button
                key={opcao}
                type="button"
                onClick={() => setDesempenhoIndividualVisao(opcao)}
                className={`py-1.5 px-3.5 text-xs rounded-md font-medium transition-all uppercase tracking-tight cursor-pointer ${
                  desempenhoIndividualVisao === opcao
                    ? 'bg-white text-teal-600 shadow-xs font-semibold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {opcao === 'Desempenho' ? 'Recorrência Mês' : 'Zerando Hoje'}
              </button>
            ))}
          </div>
        </div>

        {/* Table representation */}
      <div className={`overflow-auto max-h-[380px] border border-slate-200/60 rounded-lg ${individualSellersData.length <= 4 ? 'min-h-[260px]' : ''}`}>
        <table className="w-full text-left border-collapse text-xs"></table>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <th className="p-3 sticky top-0 left-0 bg-slate-50 z-10 w-56 min-w-[224px] max-w-[224px] border-r border-slate-200 shadow-[inset_-1px_0_0_#e2e8f0]">Nome</th>
                <th className="p-3 sticky top-0 bg-slate-50 z-5">Canal</th>
                <th className="p-3 sticky top-0 bg-slate-50 z-5">Cidade</th>
                <th className="p-3 sticky top-0 bg-slate-50 z-5">Liderança Aninhada</th>
                <th className="p-3 text-center bg-emerald-50/40 text-emerald-800 border-x border-emerald-100/60 transition-all font-semibold sticky top-0 z-5">Total de dias com venda</th>
                <th className="p-3 text-center bg-rose-50/40 text-rose-800 border-x border-rose-100/60 transition-all font-semibold sticky top-0 z-5">Total de dias que zerou</th>
                <th className="p-3 text-center bg-teal-50/50 text-teal-900 border-x border-teal-100/70 transition-all font-bold sticky top-0 z-5">Aproveitamento (%)</th>
                <th className="p-3 text-center tracking-wider sticky top-0 bg-slate-50 z-5">Obs.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {individualSellersData.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-slate-400">
                     Nenhum vendedor encontrado com essa característica.
                  </td>
                </tr>
              ) : (
                individualSellersData.map((v, idx) => {
                  const totalDias = v.diasComVenda + v.diasSemVenda;
                  const aproveitamentoLabel = totalDias > 0 
                    ? `${((v.diasComVenda / totalDias) * 100).toFixed(0)}%`
                    : '0%';

                  return (
                    <tr
                      key={v.id}
                      onClick={() => handleVendedorClick(v.id)}
                      className={`hover:bg-slate-50 transition-colors cursor-pointer group ${
                        crossFilters.vendedorId === v.id ? 'bg-[#2dd4bf]/10 font-medium' : ''
                      }`}
                    >
                      <td className={`p-3 sticky left-0 z-5 w-56 min-w-[224px] max-w-[224px] border-r border-slate-200 shadow-[inset_-1px_0_0_#e2e8f0] ${
                        crossFilters.vendedorId === v.id ? 'bg-[#2dd4bf]/15 font-semibold' : 'bg-white group-hover:bg-slate-50'
                      }`}>
                        <div className="flex items-center gap-2 overflow-hidden">
                          <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-700 font-bold font-sans shrink-0">
                            {v.vendedor.charAt(0)}
                          </div>
                          <div className="truncate">
                            <p className="font-semibold text-slate-900 truncate" title={v.vendedor}>{v.vendedor}</p>
                            <span className="text-[10px] text-slate-400 capitalize bg-slate-50 border px-1 py-0.1 rounded inline-block">
                              {v.isAtivo ? 'Ativo' : v.status}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 text-slate-600">{v.canal}</td>
                      <td className="p-3 text-slate-600">{v.cidade}</td>
                      
                      {/* Nested Leadership markup as requested */}
                      <td className="p-3">
                        <strong className="text-slate-800 font-bold text-xs">{v.gerente}</strong>
                        <div className="text-[11px] text-slate-400 font-normal">{v.coordenacao}</div>
                      </td>

                      {/* Total de dias com venda column without extra tooltip */}
                      <td className="p-3 text-center text-[11px] font-medium bg-emerald-50/15 border-x border-emerald-100/30 transition-all font-mono text-slate-700 font-semibold">
                        {v.status !== 'ATIVO' ? (
                          <span className="italic text-slate-400">Ausente ({v.status})</span>
                        ) : (
                          <span className="inline-block bg-emerald-100/70 hover:bg-emerald-200/90 text-emerald-800 px-2.5 py-1 rounded font-mono font-bold min-w-[32px] text-center transition-all shadow-xs">
                            {v.diasComVenda}
                          </span>
                        )}
                      </td>

                      {/* Total de dias que zerou column without extra tooltip */}
                      <td className="p-3 text-center text-[11px] font-medium bg-rose-50/15 border-x border-rose-100/30 transition-all font-mono text-slate-700 font-semibold">
                        {v.status !== 'ATIVO' ? (
                          <span className="italic text-slate-400">Ausente ({v.status})</span>
                        ) : (
                          <span className="inline-block bg-rose-100/70 hover:bg-rose-200/90 text-rose-800 px-2.5 py-1 rounded font-mono font-bold min-w-[32px] text-center transition-all shadow-xs">
                            {v.diasSemVenda}
                          </span>
                        )}
                      </td>

                      {/* Aproveitamento column without extra tooltip */}
                      <td className="p-3 text-center text-[11px] bg-teal-50/20 border-x border-teal-100/40 font-bold text-teal-900 transition-all font-mono">
                        {v.status !== 'ATIVO' ? (
                          <span className="italic text-slate-400">Ausente</span>
                        ) : (
                          <span className="inline-block bg-teal-100 hover:bg-teal-200 text-teal-900 px-3 py-1 rounded font-mono font-bold tracking-tight shadow-xs min-w-[50px]">
                            {aproveitamentoLabel}
                          </span>
                        )}
                      </td>

                      {/* Obs. Column with the Eye icon triggering the custom daily sales trend tooltip on hover */}
                      <td 
                        className="p-3 text-center relative"
                        onMouseEnter={() => setHoveredVendedorIdObs(v.id)}
                        onMouseLeave={() => setHoveredVendedorIdObs(null)}
                        onClick={(e) => e.stopPropagation()} // Prevent row click event when interacting with eye icon
                      >
                        <div className="flex items-center justify-center">
                          <span className="p-1 px-2 rounded-md hover:bg-slate-100 transition-all text-slate-400 hover:text-teal-600 cursor-help">
                            <Eye className="w-4 h-4 shrink-0" />
                          </span>
                        </div>

                        {/* RENDER CUSTOM SPARKLINES TOOLTIP OVERLAY ON EYE HOVER AS REQUESTED */}
                    
  
                      {hoveredVendedorIdObs === v.id && (
                        <div className={`absolute right-full mr-2 z-50 bg-white border border-slate-200 p-4 rounded-xl shadow-2xl w-[420px] custom-tooltip-shadow pointer-events-none animate-in duration-150 ${
                          idx < 4 ? 'top-0 slide-in-from-top-2' : 'bottom-0 slide-in-from-bottom-2'
                        }`}>
                          <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-2.5"> Dias que Zerou: {v.vendedor}</p>
                          <div className="h-36 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              {/* Trocado AreaChart por LineChart */}
                              <LineChart data={v.dailyHistory} margin={{ top: 20, right: 15, left: -10, bottom: 15 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                
                                <XAxis 
                                  dataKey="dayLabel" 
                                  padding={{ left: 15, right: 10 }} 
                                  tick={{ fontSize: 9, fill: '#334155', fontWeight: 600 }}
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
                                  width={22}
                                  domain={[0, 'dataMax + 1']}
                                />
                                {/* Trocado Area por Line e removido o "fill" colorido */}
                                <Line 
                                  type="monotone" 
                                  dataKey="diasQueZerouAcumulado" 
                                  stroke="#f43f5e" 
                                  strokeWidth={2} 
                                  // dot={{ r: 3.5, fill: '#f43f5e' }}
                                  // activeDot={{ r: 5 }}
                                  dot={false}
                                  activeDot={false}
                                >
                                  
                                  <LabelList 
                                    dataKey="diasQueZerouAcumulado" 
                                    position="top" 
                                    style={{ fill: '#e11d48', fontSize: '9px', fontWeight: 'bold' }} 
                                    formatter={(val: any) => typeof val === 'number' ? val : val}
                                  />
                                </Line>
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ----------------- BLOCO 6: PRODUTIVIDADE DIÁRIA DETALHADA matriz ----------------- */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm relative">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-4 border-b border-slate-100 pb-3 gap-3">
          <div>
            <h3 className="font-display font-bold text-sm text-slate-800 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600" />
              Bloco 6: Produtividade Diária Detalhada (Matriz de Vendas)
            </h3>
            <p className="text-xs text-slate-400">Consolidado matricial por dias do mês. Passe o mouse em itens FTTH ou 5G para abrir a quebra de indicadores_mock.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Local Droplist with search to filter ONLY this matrix */}
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Pesquisar vendedor local..."
                value={matrizSearch}
                onChange={e => setMatrizSearch(e.target.value)}
                className="pl-8 pr-3 py-1 text-xs border border-slate-200 rounded-lg w-44 bg-slate-50 focus:bg-white transition-all focus:ring-1 focus:ring-teal-500"
              />
              {matrizSearch.trim() !== '' && (
                <button onClick={() => setMatrizSearch('')} className="absolute right-2 top-2 text-xs text-slate-400 hover:text-slate-600 cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Toggle buttons */}
            <div className="flex bg-slate-100 p-1 rounded-lg gap-1 border border-slate-200">
              {(['vendedor', 'gerencia', 'coordenacao', 'cidade'] as const).map(modo => (
                <button
                  key={modo}
                  type="button"
                  onClick={() => setMatrizVisao(modo)}
                  className={`py-1 px-2.5 text-[10px] uppercase tracking-wider rounded-md font-semibold transition-all cursor-pointer ${
                    matrizVisao === modo
                      ? 'bg-white text-teal-700 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {modo === 'vendedor' ? 'Consultor' : modo === 'gerencia' ? 'Gerência' : modo === 'coordenacao' ? 'Coordenação' : 'Cidade'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Matrix grid table layout */}
        <div className="overflow-x-auto max-h-[480px]">
          <table className="w-full text-left border-collapse border border-slate-200 text-[11px] font-sans">
            <thead>
              <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
                <th className="p-2 border border-slate-200 sticky top-0 left-0 bg-slate-100 z-10 w-44 min-w-[176px] max-w-[176px]">
                  {matrizVisao === 'vendedor' ? 'Consultor' : matrizVisao === 'gerencia' ? 'Gerência' : matrizVisao === 'coordenacao' ? 'Coordenação' : 'Cidade'}
                </th>
                {matrizVisao === 'vendedor' && (
                  <th className="p-2 border border-slate-200 sticky top-0 left-[176px] bg-slate-100 z-10 w-24 min-w-[96px] max-w-[96px]">Canal</th>
                )}
                <th className={`p-2 border border-slate-200 sticky top-0 bg-slate-100 z-10 w-28 min-w-[112px] max-w-[112px] ${
                  matrizVisao === 'vendedor' ? 'left-[272px]' : 'left-[176px]'
                }`}>Serviço</th>
                {matrixData.cols.map(col => {
                  let cellBg = 'bg-slate-100';
                  let textColor = 'text-slate-700';
                  let titleStr = '';
                  
                  if (col.isSunday) {
                    cellBg = 'bg-red-100/80';
                    textColor = 'text-red-700 font-bold';
                    titleStr = 'Domingo';
                  } else if (col.isSaturday) {
                    cellBg = 'bg-amber-100/80';
                    textColor = 'text-amber-800 font-bold';
                    titleStr = 'Sábado';
                  } else if (col.isHoliday) {
                    cellBg = 'bg-purple-100/80';
                    textColor = 'text-purple-700 font-bold';
                    titleStr = 'Feriado';
                  }
                  
                  return (
                    <th
                      key={col.raw}
                      title={titleStr}
                      className={`p-1.5 border border-slate-200 text-center font-mono text-[9px] uppercase tracking-normal min-w-[62px] whitespace-nowrap sticky top-0 z-5 ${cellBg} ${textColor}`}
                    >
                      {col.display} - {col.weekDayLabel}
                    </th>
                  );
                })}
                <th className="p-2 border border-slate-200 text-center font-bold sticky top-0 bg-slate-100 z-5">Total</th>
              </tr>
            </thead>
            {/* Removemos o divide-y antigo do tbody para termos controle manual das linhas */}
            <tbody className="bg-white">
              {matrixData.rows.length === 0 ? (
                <tr>
                  <td colSpan={30} className="p-6 text-center text-slate-400">Nenhuma linha de produção corresponde a essa seleção local.</td>
                </tr>
              ) : (
                matrixData.rows.map((row, idx) => {
                  return (
                    <tr 
                      key={row.rowKey} 
                      // 🚀 A MÁGICA ACONTECE AQUI 🚀
                      // Se for a primeira linha do consultor (e não for a primeira linha da tabela toda), 
                      // ele aplica uma borda dupla (border-t-2) e mais escura (slate-400).
                      // Caso contrário, usa a bordinha fina e clara normal.
                      className={`hover:bg-slate-50/50 transition-colors ${
                        row.isFirstRowForServerData && idx !== 0 
                          ? 'border-t-2 border-t-slate-400/80' 
                          : 'border-t border-t-slate-200/60'
                      }`}
                    >
                      {/* Merge Values logic implementation as requested */}
                      {row.isFirstRowForServerData ? (
                        <>
                          <td
                            rowSpan={row.serviceRowsCount}
                            className="p-2 border border-slate-200 sticky left-0 bg-white z-5 font-bold text-slate-900 border-r-2 border-slate-300 align-middle w-44 min-w-[176px] max-w-[176px]"
                          >
                            <div className="ellipse truncate" title={row.vendedorNome}>
                              {row.vendedorNome}
                            </div>
                            <div className="text-[10px] text-slate-400 font-normal">
                              Total período: <strong className="font-mono">{row.totalServerData}</strong>
                            </div>
                          </td>
                          {matrizVisao === 'vendedor' && (
                            <td
                              rowSpan={row.serviceRowsCount}
                              className="p-2 border border-slate-200 sticky left-[176px] bg-white z-5 align-middle text-slate-500 whitespace-nowrap w-24 min-w-[96px] max-w-[96px]"
                            >
                              {row.canal}
                            </td>
                          )}
                        </>
                      ) : null}

                      {/* Service column */}
                      <td className={`p-2 border border-slate-200 bg-slate-50 font-bold text-slate-700 whitespace-nowrap sticky z-5 text-[10px] w-28 min-w-[112px] max-w-[112px] border-r-2 border-slate-300 ${
                        matrizVisao === 'vendedor' ? 'left-[272px]' : 'left-[176px]'
                      }`}>
                        {row.servico}
                      </td>

                      {/* Daily values with custom triggers */}
                      {matrixData.cols.map(col => {
                        const val = row.dailyValues[col.raw] || 0;
                        const isInteractiveCell = true; // All sales (FTTH, FWA, 5G, Renovacao) are now interactive with custom indicator breakdowns!
                        
                        let cellClassName = '';
                        if (val > 0) {
                          if (col.isSunday) {
                            cellClassName = 'bg-teal-50 text-teal-900 font-extrabold ring-1 ring-inset ring-red-100/75 hover:bg-teal-100/95 transition-all cursor-help';
                          } else if (col.isSaturday) {
                            cellClassName = 'bg-teal-50 text-teal-900 font-extrabold ring-1 ring-inset ring-amber-100/75 hover:bg-teal-100/95 transition-all cursor-help';
                          } else if (col.isHoliday) {
                            cellClassName = 'bg-teal-50 text-teal-900 font-extrabold ring-1 ring-inset ring-purple-100/75 hover:bg-teal-100/95 transition-all cursor-help';
                          } else {
                            cellClassName = 'bg-teal-50 text-teal-800 font-bold hover:bg-teal-100 transition-colors cursor-help';
                          }
                        } else {
                          // No sales
                          if (col.isSunday) {
                            cellClassName = 'bg-red-50/30 text-rose-300 font-light';
                          } else if (col.isSaturday) {
                            cellClassName = 'bg-amber-50/20 text-amber-300 font-light';
                          } else if (col.isHoliday) {
                            cellClassName = 'bg-purple-50/20 text-purple-300 font-light';
                          } else {
                            cellClassName = 'text-slate-300';
                          }
                        }

                        return (
                          <td
                            key={col.raw}
                            onMouseEnter={(e) => handleCellHover(e, row, col.raw, val)}
                            onMouseLeave={() => setHoveredCell(null)}
                            className={`p-1 border border-slate-200 text-center font-mono text-xs ${cellClassName}`}
                          >
                            {val > 0 ? val : '-'}
                          </td>
                        );
                      })}

                      {/* Metric column */}
                      <td className="p-2 border border-slate-200 text-center font-mono font-bold bg-slate-50 text-slate-800">
                        {row.totalServico}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Matriz Hover indicator break down modal (Tooltip page dynamic logic) */}
        {hoveredCell && hoveredCellBreakdown && (() => {
          const getMonthAbbr = (dateStr: string) => {
            const m = dateStr.substring(5, 7);
            const months: { [key: string]: string } = {
              '01': 'JAN', '02': 'FEV', '03': 'MAR', '04': 'ABR', '05': 'MAI', '06': 'JUN',
              '07': 'JUL', '08': 'AGO', '09': 'SET', '10': 'OUT', '11': 'NOV', '12': 'DEZ'
            };
            return months[m] || 'JUN';
          };

          return (
            <div
              className="absolute z-50 bg-slate-950 text-white p-4 rounded-xl shadow-2xl w-64 border border-slate-800 animate-in fade-in duration-150 pointer-events-none"
              style={{
                left: `${Math.min((hoveredCell.parentWidth || 1000) - 270, Math.max(10, hoveredCell.x - 128))}px`,
                top: `${hoveredCell.y - 135}px`,
              }}
            >
              {/* Day and Service Detail */}
              <div className="border-b border-slate-800 pb-1.5 mb-2 flex justify-between items-center text-[10px] text-slate-400 uppercase tracking-wider font-bold">
                <span>DETALHAMENTO DO DIA</span>
                <span className="font-mono text-teal-400 font-bold">
                  {hoveredCell.day.substring(8)} {getMonthAbbr(hoveredCell.day)}
                </span>
              </div>
              <p className="font-bold mb-2 text-teal-400 text-xs">Serviço: {hoveredCell.service}</p>
              
              {/* Indicators list */}
              <div className="space-y-1 my-2">
                {hoveredCellBreakdown.length === 0 ? (
                  <div className="text-[10px] text-slate-500 italic py-1 text-center">Nenhum indicador correspondente</div>
                ) : (
                  hoveredCellBreakdown.map((item, i) => (
                    <div key={i} className="flex justify-between items-center text-[11px] py-0.5">
                      <span className="text-slate-300">{item.label}:</span>
                      <span className="font-mono font-bold text-teal-400">{item.count}</span>
                    </div>
                  ))
                )}
              </div>

              {/* Total Consolidated */}
              <div className="border-t border-slate-800 pt-2 mt-2 flex justify-between items-center text-[11px] text-slate-400">
                <span className="font-medium text-slate-300">Total Consolidado:</span>
                <strong className="font-mono text-white text-xs font-extrabold">{hoveredCell.value}</strong>
              </div>
            </div>
          );
        })()}
      </div>

      {/* ----------------- BLOCO 7: PDU (ACTIVE HC) ----------------- */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-4 border-b border-slate-100 pb-3 gap-3">
          <div className="space-y-1">
            {/* DAX computed titles */}
            <h4 className="font-display font-medium text-xs text-teal-600 tracking-wider uppercase font-bold">
              {pduTitleLine1}
            </h4>
            <h3 className="font-display font-bold text-sm text-slate-800">
              {pduTitleLine2}
            </h3>
            {/* <p className="text-xs text-slate-400">Acompanhamento diário da PDU acumulada e produção de fechamento do sistema.</p> */}
          </div>

          <div className="flex bg-slate-100 p-1 rounded-lg gap-1 border border-slate-200">
            <button
              onClick={() => setPduModo('acumulado')}
              className={`py-1 px-3 text-xs rounded-md font-medium transition-all cursor-pointer ${
                pduModo === 'acumulado'
                  ? 'bg-white text-teal-600 shadow-xs font-semibold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              PDU Dia
            </button>
            <button
              onClick={() => setPduModo('mensal')}
              className={`py-1 px-3 text-xs rounded-md font-medium transition-all cursor-pointer ${
                pduModo === 'mensal'
                  ? 'bg-white text-teal-600 shadow-xs font-semibold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              PDU Mês
            </button>
          </div>
        </div>

        {pduModo === 'acumulado' ? (
          <div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={pduAcumuladaData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorPdu" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(2, 89%, 48%)" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="hsl(2, 89%, 48%)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis 
                      dataKey="name" 
                height={60} /* Aumenta um pouco a altura para caber o texto inclinado */
                interval={0} 
                angle={-45} /* Inclina o texto em 45 graus */
                textAnchor="end" /* Alinha o final do texto com a linha do eixo */
                tick={{ fontSize: 10, fill: '#334155', fontWeight: 600 }} 
                axisLine={{ stroke: '#e2e8f0' }} 
                tickLine={false} 
                  />
                  <YAxis tick={{ fontSize: 9, fill: '#e05864' }} axisLine={false} tickLine={false} />
                  <ChartTooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-slate-900 text-white p-3 border border-slate-800 rounded-lg shadow-xl text-xs font-sans">
                            <p className="font-bold border-b border-slate-800 pb-1 mb-1">{payload[0].payload.name} Jun</p>
                            <p className="text-sky-300">👥 PDU Acumulada: <strong className="font-mono">{payload[0].value}</strong></p>
                            <p className="text-slate-400">📦 Produção do Dia: <strong className="font-mono">{payload[0].payload["Produção Diária"]}</strong></p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area type="monotone" dataKey="PDU Acumulada" stroke="#eb371fe7" strokeWidth={2.5} fillOpacity={1} fill="url(#colorPdu)"
                  dot={{ r: 3.5, fill: '#eb371fe7', stroke: '#ffffff', strokeWidth: 1.5 }} /* <-- BOLINHA PEQUENA AQUI */
                  activeDot={{ r: 6, fill: '#eb371fe7', stroke: '#ffffff', strokeWidth: 2 }}
                  
                  >
                    <LabelList dataKey="PDU Acumulada" position="top" style={{ fontSize: '14px', fill: '#010b11', fontWeight: 'bold' }} />
                  </Area>
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="w-full border border-slate-200 rounded-xl p-5 bg-white shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] bg-indigo-50 border border-indigo-200 text-indigo-800 rounded px-2.5 py-0.5 font-bold uppercase tracking-wider inline-block">
                  Cálculo: (Produção dos HCs ativos no fechamento / Dias Úteis) / Total desses mesmos HCs ativos.

                </span>
                <p className="text-[11px] text-slate-500 mt-1 font-sans">
                  
                </p>
              </div>
              <div className="p-2 bg-amber-50/50 rounded-lg border border-amber-100 text-[10px] text-amber-800 max-w-sm font-sans self-start">
                {"💡Recalculados instantaneamente conforme os filtros de busca."}
              </div>
            </div>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
              {/* 1. Trocamos LineChart por AreaChart */}
              <AreaChart data={pduMensalFechadoData} margin={{ top: 15, right: 30, left: -20, bottom: 5 }}>
                
                {/* 2. Adicionamos as definições da sombra (Degradê) */}
                <defs>
                  <linearGradient id="colorPduMes" x1="0" y1="0" x2="0" y2="1">
                    {/* 👇 AQUI VOCÊ MUDA A COR DA SOMBRA (stopColor) E A FORÇA DELA (stopOpacity) 👇 */}
                    <stop offset="5%" stopColor="hsl(2, 89%, 48%)" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="hsl(2, 89%, 48%)" stopOpacity={0}/>
                  </linearGradient>
                </defs>

                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                
                <ChartTooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-900/95 backdrop-blur-md text-white p-3.5 border border-slate-800 rounded-lg shadow-xl text-xs font-sans space-y-2 min-w-[200px]">
                          <div className="font-bold border-b border-slate-700/60 pb-1.5 mb-1 text-teal-400 text-[11px] flex justify-between items-center gap-3">
                            <span>{data.name}</span>
                            {data.variation && (
                              <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded-sm ${
                                data.variation.includes('▲') ? 'bg-emerald-500/20 text-emerald-300' :
                                data.variation.includes('▼') ? 'bg-red-500/20 text-red-300' : 'bg-indigo-500/20 text-indigo-300'
                              }`}>
                                {data.variation}
                              </span>
                            )}
                          </div>
                          
                          <p className="flex justify-between items-center pb-1 text-[11px] font-bold border-b border-slate-800/80">
                            <span className="text-teal-300">PDU Mensal:</span>
                            <span className="font-mono text-teal-400 text-sm">{payload[0].value}</span>
                          </p>
                          <p className="flex justify-between items-center pb-1 text-[11px] font-bold border-b border-slate-800/80 text-slate-400">
                            <span>Volume Total:</span>
                            <span className="font-mono">{data.volume}</span>
                          </p>
                          <p className="flex justify-between items-center pb-1 text-[11px] font-bold border-b border-slate-800/80 text-slate-400">
                            <span>Total HC Ativo:</span>
                            <span className="font-mono">{data.hc}</span>
                          </p>

                          <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider pt-0.5 leading-none">Detalhamento por Serviço:</p>
                          
                          <div className="space-y-1 font-sans text-[11px]">
                            {(!filters.servico || filters.servico.length === 0 || filters.servico.includes('INTERNET')) && (
                              <p className="flex items-center justify-between text-slate-300">
                                <span className="flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                                  FTTH (Internet)
                                </span>
                                <strong className="font-mono text-slate-105">{data.FTTH}</strong>
                              </p>
                            )}
                            {(!filters.servico || filters.servico.length === 0 || filters.servico.includes('FWA')) && (
                              <p className="flex items-center justify-between text-slate-300">
                                <span className="flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500"></span>
                                  FWA
                                </span>
                                <strong className="font-mono text-slate-105">{data.FWA}</strong>
                              </p>
                            )}
                            {(!filters.servico || filters.servico.length === 0 || filters.servico.includes('5G')) && (
                              <p className="flex items-center justify-between text-slate-300">
                                <span className="flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                  5G (Chips)
                                </span>
                                <strong className="font-mono text-slate-105">{data['5G']}</strong>
                              </p>
                            )}
                            {(!filters.servico || filters.servico.length === 0 || filters.servico.includes('RENOVAÇÃO')) && (
                              <p className="flex items-center justify-between text-slate-300">
                                <span className="flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                  RENOVAÇÃO
                                </span>
                                <strong className="font-mono text-slate-105">{data.RENOVAÇÃO}</strong>
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                
                {/* 3. Trocamos Line por Area e chamamos a url(#colorPduMes) no fill */}
                <Area 
                  type="monotone" 
                  dataKey="pdu" 
                  stroke="#e60c0c" /* 👇 AQUI É A COR DA LINHA 👇 */
                  strokeWidth={3} 
                  fillOpacity={1} 
                  fill="url(#colorPduMes)" 
                  dot={{ r: 3.5, fill: '#eb371fe7', stroke: '#ffffff', strokeWidth: 1.5 }} /* <-- BOLINHA PEQUENA AQUI */
                    activeDot={{ r: 6, fill: '#eb371fe7', stroke: '#ffffff', strokeWidth: 2 }}
                  name="Volume de Produção" 
                  
                >
                  {/* 👇 AQUI É A COR DO NÚMERO QUE FICA EM CIMA DA LINHA (fill) 👇 */}
                  <LabelList dataKey="pdu" position="top" style={{ fontSize: '14px', fill: '#050505', fontWeight: 'bold' }} />
                </Area>
              </AreaChart>
            </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}

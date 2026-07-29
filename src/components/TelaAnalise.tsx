import React, { useState, useMemo } from 'react';
import { FilterState, ServerData, Holiday } from '../types';
import { CrossFilterState, getFilteredData, getDateRangeList, formatPortugueseDate } from '../utils/filterEngine';
import { fn_FiltroDiaUtil, fn_SomaVendas, fn_Total_HC_Ativos, fn_HC_Zerados_Diario, fn_MaxDiasUteis } from '../utils/coreLogic';
import { Search, Calendar, ChevronDown, Check, X, ShieldAlert, Sparkles, User, Sun, Award, HelpCircle, Eye } from 'lucide-react';

interface TelaAnaliseProps {
  dados: ServerData[];
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  crossFilters: CrossFilterState;
  setCrossFilters: React.Dispatch<React.SetStateAction<CrossFilterState>>;
}

export default function TelaAnalise({
  dados,
  filters,
  setFilters,
  crossFilters,
  setCrossFilters,
}: TelaAnaliseProps) {
  // ---- Local state ----
  const [activeTab, setActiveTab] = useState<'produtividade' | 'churn'>('produtividade');
  const [localVendedorSearch, setLocalVendedorSearch] = useState('');
  const [matrizVisao, setMatrizVisao] = useState<'vendedor' | 'gerencia' | 'coordenacao' | 'cidade'>('vendedor');
  const [zeradosVisao, setZeradosVisao] = useState<'vendedor' | 'gerencia' | 'coordenacao' | 'cidade'>('vendedor');
  const [showCalculationInfo, setShowCalculationInfo] = useState(false);
  
  // Row hover state for Vacation overlay Card (Sinalizador de Férias)
  const [hoveredVendedorId, setHoveredVendedorId] = useState<string | null>(null);

  // Cell hover breakdown states for the Matrix row-level Tooltip
  const [hoveredCell, setHoveredCell] = useState<{
    rowKey: string;
    day: string;
    value: number;
    service: string;
    vendedorId: string;
    x: number;
    y: number;
  } | null>(null);

  // ---- Engine Calculations ----
  const filteredData = useMemo(() => getFilteredData(dados, filters, crossFilters), [dados, filters, crossFilters]);
  const filteredSellers = useMemo(() => {
    const map = new Map<number, ServerData>();
    filteredData.forEach(d => { if(!map.has(d.matricula)) map.set(d.matricula, d) });
    return Array.from(map.values());
  }, [filteredData]);
  const filteredProduction = filteredData;
  const daysList = useMemo(() => getDateRangeList(filters.dataInicial, filters.dataFinal), [filters.dataInicial, filters.dataFinal]);

  // Apply local vendor search filter inside this page's cards
  const searchedSellers = useMemo(() => {
    if (!localVendedorSearch.trim()) return filteredSellers;
    return filteredSellers.filter(v =>
      v.consultor.toLowerCase().includes(localVendedorSearch.toLowerCase())
    );
  }, [filteredSellers, localVendedorSearch]);

  // Helper to match row.data (YYYY-MM-DD) to col.raw (MMM-YYYY, e.g. JUN-2026)
  const isRowInMonth = (rowDataStr: string, colRaw: string) => {
    if (!rowDataStr) return false;
    const parts = rowDataStr.split('-');
    if (parts.length < 2) return false;
    const year = parts[0];
    const monthNum = parts[1];
    const monthsMap: { [key: string]: string } = {
      '01': 'JAN', '02': 'FEV', '03': 'MAR', '04': 'ABR', '05': 'MAI', '06': 'JUN',
      '07': 'JUL', '08': 'AGO', '09': 'SET', '10': 'OUT', '11': 'NOV', '12': 'DEZ'
    };
    const m = monthsMap[monthNum] || monthNum;
    return `${m}-${year}` === colRaw;
  };

  // Extract unique months present in the active date filters
  const dynamicCols = useMemo(() => {
    const monthsSet = new Set<string>();
    daysList.forEach(d => {
      const parts = d.split('-');
      if (parts.length >= 2) {
        monthsSet.add(`${parts[0]}-${parts[1]}`);
      }
    });
    const sortedMonths = Array.from(monthsSet).sort();
    const monthsMap: { [key: string]: string } = {
      '01': 'JAN', '02': 'FEV', '03': 'MAR', '04': 'ABR', '05': 'MAI', '06': 'JUN',
      '07': 'JUL', '08': 'AGO', '09': 'SET', '10': 'OUT', '11': 'NOV', '12': 'DEZ'
    };
    const mapped = sortedMonths.map(m => {
      const [year, month] = m.split('-');
      const display = `${monthsMap[month] || month}-${year}`;
      return { raw: display, display };
    });
    if (mapped.length === 0) {
      return [{ raw: 'JUN-2026', display: 'JUN-2026' }];
    }
    return mapped;
  }, [daysList]);

  // ---- Matrix view calculations - Monthly Productivity Matrix ----
  const matrixData = useMemo(() => {
    const cols = dynamicCols;

    const getMonthlyValue = (vId: number, serv: string, monthRaw: string) => {
      return filteredProduction
        .filter(p => p.matricula === vId && isRowInMonth(p.data, monthRaw) && (
          serv === 'FTTH' ? p.servico === 'INTERNET' : p.servico === serv
        ))
        .reduce((s, item) => s + item.total_vendas, 0);
    };

    const getGroupMonthlyValue = (gSellerIds: Set<number>, serv: string, monthRaw: string) => {
      return filteredProduction
        .filter(p => gSellerIds.has(p.matricula) && isRowInMonth(p.data, monthRaw) && (
          serv === 'FTTH' ? p.servico === 'INTERNET' : p.servico === serv
        ))
        .reduce((s, item) => s + item.total_vendas, 0);
    };

    if (matrizVisao === 'vendedor') {
      const rows: any[] = [];
      searchedSellers.forEach(v => {
        const servicesList = ['FTTH', 'FWA', '5G', 'RENOVAÇÃO'];
        
        let totalServerData = 0;
        servicesList.forEach(serv => {
          cols.forEach(col => {
            totalServerData += getMonthlyValue(v.matricula, serv, col.raw);
          });
        });

        servicesList.forEach((serv, servIdx) => {
          const rowKey = `${v.matricula}-${serv}`;
          const monthlyValues: { [key: string]: number } = {};
          
          cols.forEach(col => {
            monthlyValues[col.raw] = getMonthlyValue(v.matricula, serv, col.raw);
          });

          const totalServico = Object.values(monthlyValues).reduce((a, b) => a + b, 0);

          rows.push({
            rowKey,
            vendedorId: v.matricula,
            vendedorNome: v.consultor,
            dias_restantes_experiencia: v.dias_restantes_experiencia,
            status_experiencia: v.status_experiencia,
            canal: v.canal,
            servico: serv,
            monthlyValues,
            totalServico,
            totalServerData,
            isFirstRowForServerData: servIdx === 0,
            serviceRowsCount: servicesList.length,
          });
        });
      });
      return { cols, rows };
    } else {
      const rows: any[] = [];
      const groupsMap: { [key: string]: ServerData[] } = {};

      searchedSellers.forEach(v => {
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
        
        let totalGrupo = 0;
        servicesList.forEach(serv => {
          cols.forEach(col => {
            totalGrupo += getGroupMonthlyValue(gSellerIds, serv, col.raw);
          });
        });

        servicesList.forEach((serv, servIdx) => {
          const rowKey = `${groupName}-${serv}`;
          const monthlyValues: { [key: string]: number } = {};
          
          cols.forEach(col => {
            monthlyValues[col.raw] = getGroupMonthlyValue(gSellerIds, serv, col.raw);
          });

          const totalServico = Object.values(monthlyValues).reduce((a, b) => a + b, 0);

          rows.push({
            rowKey,
            vendedorId: '',
            vendedorNome: groupName,
            canal: '',
            servico: serv,
            monthlyValues,
            totalServico,
            totalServerData: totalGrupo,
            isFirstRowForServerData: servIdx === 0,
            serviceRowsCount: servicesList.length,
          });
        });
      });
      return { cols, rows };
    }
  }, [searchedSellers, filteredProduction, matrizVisao, dynamicCols]);

  // Matrix cell tooltip calculations
  const handleCellHover = (e: React.MouseEvent, row: any, month: string, value: number) => {
    if (value === 0) {
      setHoveredCell(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setHoveredCell({
      rowKey: row.rowKey,
      day: month,
      value,
      service: row.servico,
      vendedorId: row.vendedorId,
      x: rect.left + window.scrollX,
      y: rect.top + window.scrollY - 100,
    });
  };

  const hoveredCellBreakdown = useMemo(() => {
    if (!hoveredCell) return null;
    const { vendedorId, day, service } = hoveredCell;
    
    const isGroup = sellerIdIsEmpty(vendedorId);
    let items = filteredProduction.filter(p => isRowInMonth(p.data, day));
    
    if (!isGroup) {
      items = items.filter(it => it.matricula === Number(vendedorId));
    } else {
      const grpId = hoveredCell.rowKey.split('-')[0];
      items = items.filter(it => {
        if (matrizVisao === 'gerencia') return it.gerente === grpId;
        if (matrizVisao === 'coordenacao') return it.coordenacao === grpId;
        return (it.cidade_vendedor || it.cidade || '') === grpId;
      });
    }

    const matchedService = service === 'FTTH' ? 'INTERNET' : service;
    items = items.filter(it => it.servico === matchedService);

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

  // Helper inside component to format month keys (e.g. 2026-05 -> Maio de 2026)
  function formatMonthKey(monthKey: string): string {
    const [year, month] = monthKey.split('-');
    const monthNames = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    const monthIdx = parseInt(month, 10) - 1;
    return `${monthNames[monthIdx] || month} de ${year}`;
  }

  // ---- Calculation: Media de Zerados por Mes ----
  interface MediaZeradosMes {
    mes: string;
    totalHC: number;
    totalDiasUteis: number;
    totalZeradosOcorrencias: number;
    mediaZeradosPorDiaUtil: number;
    detalhesDias: Array<{
      dataStr: string;
      diasUteisAcumulado: number;
      zeradosCount: number;
      totalHC: number;
    }>;
  }

  const mediaZeradosMatrixCols = dynamicCols;

  const mediaZeradosMatrixData = useMemo(() => {
    const cols = mediaZeradosMatrixCols;
    const rows: Array<{
      rowKey: string;
      vendedorId?: number | string;
      name: string;
      canal: string;
      dias_restantes_experiencia?: number;
      status_experiencia?: string;
      monthlyValues: { [month: string]: number };
      monthlyPercentages: { [month: string]: number };
      consolidado: number;
      consolidadoPct: number;
    }> = [];

    // Restrição Global do Bloco 1 de Produtividade: Sempre chamar a função fn_FiltroDiaUtil()
    const filteredWorkingData = fn_FiltroDiaUtil(filteredData);

    if (zeradosVisao === 'vendedor') {
      searchedSellers.forEach(v => {
        const rowKey = `zerado-vendedor-${v.matricula}`;
        const monthlyValues: { [month: string]: number } = {};
        const monthlyPercentages: { [month: string]: number } = {};

        cols.forEach(col => {
          const sellerRecords = filteredWorkingData.filter(r => r.matricula === v.matricula && isRowInMonth(r.data, col.raw));
          const salesByDate = fn_SomaVendas(sellerRecords, 'data');
          
          const monthWorkingDates = Array.from(new Set(
            filteredWorkingData
              .filter(r => isRowInMonth(r.data, col.raw))
              .map(r => r.data)
          )).sort();

          let zeroSalesDays = 0;
          monthWorkingDates.forEach((d: string) => {
            const sales = salesByDate[d] || 0;
            if (sales === 0) {
              zeroSalesDays++;
            }
          });

          monthlyValues[col.raw] = zeroSalesDays;
          monthlyPercentages[col.raw] = monthWorkingDates.length > 0 ? (zeroSalesDays / monthWorkingDates.length) : 0;
        });

        const sumVal = Object.values(monthlyValues).reduce((a, b) => a + b, 0);
        const consolidado = sumVal / cols.length;

        const sumPct = Object.values(monthlyPercentages).reduce((a, b) => a + b, 0);
        const consolidadoPct = sumPct / cols.length;

        rows.push({
          rowKey,
          vendedorId: v.matricula,
          name: v.consultor,
          canal: v.canal,
          dias_restantes_experiencia: v.dias_restantes_experiencia,
          status_experiencia: v.status_experiencia,
          monthlyValues,
          monthlyPercentages,
          consolidado,
          consolidadoPct,
        });
      });
    } else {
      // Group by gerenica, coordenacao, or cidade
      const groupsMap: { [key: string]: ServerData[] } = {};
      searchedSellers.forEach(v => {
        let key = '';
        if (zeradosVisao === 'gerencia') key = v.gerente;
        else if (zeradosVisao === 'coordenacao') key = v.coordenacao;
        else key = v.cidade_vendedor || v.cidade || '';

        if (!groupsMap[key]) groupsMap[key] = [];
        groupsMap[key].push(v);
      });

      Object.entries(groupsMap).forEach(([groupName, gSellers]) => {
        const rowKey = `zerado-${zeradosVisao}-${groupName}`;
        const monthlyValues: { [month: string]: number } = {};
        const monthlyPercentages: { [month: string]: number } = {};
        const gSellerIds = new Set(gSellers.map(s => s.matricula));

        cols.forEach(col => {
          const groupRecords = filteredWorkingData.filter(r => gSellerIds.has(r.matricula) && isRowInMonth(r.data, col.raw));
          
          const monthWorkingDates = Array.from(new Set(
            filteredWorkingData
              .filter(r => isRowInMonth(r.data, col.raw))
              .map(r => r.data)
          )).sort();

          // const maxDiasUteis = fn_MaxDiasUteis(groupRecords) || monthWorkingDates.length || 1;
          const maxDiasUteis = monthWorkingDates.length || 1;

          let totalZeroSalesOccurrences = 0;
          monthWorkingDates.forEach((d: string) => {
            totalZeroSalesOccurrences += fn_HC_Zerados_Diario(groupRecords, d);
          });

          const avgSellersZeroed = totalZeroSalesOccurrences / maxDiasUteis;
          monthlyValues[col.raw] = avgSellersZeroed;
          monthlyPercentages[col.raw] = gSellerIds.size > 0 ? (avgSellersZeroed / gSellerIds.size) : 0;
        });

        const sumVal = Object.values(monthlyValues).reduce((a, b) => a + b, 0);
        const consolidado = sumVal / cols.length;

        const sumPct = Object.values(monthlyPercentages).reduce((a, b) => a + b, 0);
        const consolidadoPct = sumPct / cols.length;

        rows.push({
          rowKey,
          name: groupName,
          canal: '',
          monthlyValues,
          monthlyPercentages,
          consolidado,
          consolidadoPct,
        });
      });
    }

    return { cols, rows };
  }, [searchedSellers, filteredData, zeradosVisao, mediaZeradosMatrixCols]);

        // Fix handleSellerClick argument type and prev.matricula
      const handleSellerClick = (sellerId: number) => {
        setCrossFilters(prev => ({
          ...prev,
          vendedorId: prev.vendedorId === sellerId ? null : sellerId,
        }));
      };

  return (
    <div className="space-y-6">
      
      {/* Tab Selectors header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-100 pb-4 mb-4">
          <div>
            <h3 className="font-display font-bold text-sm text-slate-800 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded bg-amber-500"></span>
              Bloco 1: Análise de Produtividade, Experiência e Férias
            </h3>
            <p className="text-xs text-slate-400">People Analytics aplicado sobre o quadro de vendedores de vendas.</p>
          </div>

          {/* TAB OPTION BUTTONS */}
          <div className="flex flex-wrap bg-slate-100 p-1 rounded-lg gap-1 border border-slate-200">
            <button
              onClick={() => {
                setActiveTab('produtividade');
                setHoveredCell(null);
              }}
              className={`py-1.5 px-3 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'produtividade'
                  ? 'bg-white text-teal-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              ⚪ PRODUTIVIDADE MENSAL
            </button>
            <button
              onClick={() => {
                setActiveTab('churn');
                setHoveredCell(null);
              }}
              className={`py-1.5 px-3 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'churn'
                  ? 'bg-white text-teal-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              🔘 MÉDIA DE ZERADOS
            </button>
          </div>
        </div>

        {/* Local Filter input to search for vendors (Exclusive for this analysis card) */}
        {activeTab !== 'churn' && (
          <div className="relative max-w-sm mb-4">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Localizar vendedor nesta análise..."
              value={localVendedorSearch}
              onChange={e => setLocalVendedorSearch(e.target.value)}
              className="pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg w-full bg-slate-50 focus:bg-white focus:ring-1 focus:ring-teal-500 transition-all font-sans"
            />
            {localVendedorSearch.trim() !== '' && (
              <button onClick={() => setLocalVendedorSearch('')} className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
                 {/* -------------------- VIEW A: PRODUTIVIDADE MENSAL DETALHADA MATRIX -------------------- */}
          </div>
        )}

        {/* -------------------- VIEW A: PRODUTIVIDADE MENSAL DETALHADA MATRIX -------------------- */}
        {activeTab === 'produtividade' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between bg-slate-50/50 p-2 border rounded-lg">
              <span className="text-xs text-slate-600 font-medium">Controle de Hierarquia da Matriz:</span>
              <div className="flex bg-slate-100 p-0.5 rounded gap-0.5 border">
                {(['vendedor', 'gerencia', 'coordenacao', 'cidade'] as const).map(modo => (
                  <button
                    key={modo}
                    type="button"
                    onClick={() => setMatrizVisao(modo)}
                    className={`py-1 px-2.5 text-[10px] uppercase font-bold rounded cursor-pointer ${
                      matrizVisao === modo
                        ? 'bg-white text-teal-700 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {modo}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto max-h-[450px]">
              <table className="w-full text-left border-collapse border border-slate-200 text-[11px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
                    <th className="p-2 border border-slate-200 sticky left-0 bg-slate-100 z-10 w-44">
                      {matrizVisao === 'vendedor' ? 'Vendedor' : matrizVisao === 'gerencia' ? 'Gerência' : matrizVisao === 'coordenacao' ? 'Coordenação' : 'Cidade'}
                    </th>
                    {matrizVisao === 'vendedor' && <th className="p-2 border border-slate-200">Canal</th>}
                    <th className="p-2 border border-slate-200">Serviço</th>
                    {matrixData.cols.map(col => (
                      <th key={col.raw} className="px-2 py-1 border border-slate-200 text-center font-mono text-[9px] w-20">
                        {col.display}
                      </th>
                    ))}
                    <th className="p-2 border border-slate-200 text-center font-bold font-mono">Consolidado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {matrixData.rows.length === 0 ? (
                    <tr>
                      <td colSpan={30} className="p-6 text-center text-slate-400">Nenhum dado corresponde aos filtros selecionados.</td>
                    </tr>
                  ) : (
                    matrixData.rows.map(row => (
                      <tr key={row.rowKey} className="hover:bg-slate-50/50 transition-colors">
                        {row.isFirstRowForServerData ? (
                          <>
                            <td
                              rowSpan={row.serviceRowsCount}
                              className="p-2 border border-slate-200 sticky left-0 bg-white font-bold text-slate-900 border-r-2 align-middle max-w-[175px]"
                            >
                                                           <div className="ellipse truncate" title={row.vendedorNome}>{row.vendedorNome}</div>
                              {matrizVisao === 'vendedor' && (
                                <div className="my-1.5">
                                  {(row.status_experiencia || '').trim().toUpperCase() === 'EXPERIENCIA' ? (
                                    <span className="text-amber-800 bg-amber-50 border border-amber-150 px-1.5 py-0.5 rounded text-[10px] font-semibold inline-block">
                                      Em Exp.{(row.dias_restantes_experiencia !== undefined && row.dias_restantes_experiencia !== null) ? ` (${row.dias_restantes_experiencia} dias)` : ''}
                                    </span>
                                  ) : (
                                    <span className="text-slate-500 bg-slate-50 border border-slate-150 px-1.5 py-0.5 rounded text-[10px] font-normal inline-block">
                                      Efetivado
                                    </span>
                                  )}
                                </div>
                              )}
                              <div className="text-[9px] text-slate-400 font-normal">
                                Total: <strong className="font-mono">{row.totalServerData}</strong>
                              </div>
                            </td>
                            {matrizVisao === 'vendedor' && (
                              <td
                                rowSpan={row.serviceRowsCount}
                                className="p-2 border border-slate-200 align-middle text-slate-500 font-medium"
                              >
                                {row.canal}
                              </td>
                            )}
                          </>
                        ) : null}

                        <td className="p-2 border border-slate-200 bg-slate-50/40 font-bold text-slate-650 text-[10px]">
                          {row.servico}
                        </td>

                        {matrixData.cols.map(col => {
                          const val = row.monthlyValues[col.raw] || 0;
                          const isBtnInteractive = row.servico === 'FTTH' || row.servico === '5G';
                          return (
                            <td
                              key={col.raw}
                              onMouseEnter={(e) => handleCellHover(e, row, col.raw, val)}
                              onMouseLeave={() => setHoveredCell(null)}
                              className={`p-1 border border-slate-200 text-center font-mono text-xs ${
                                val > 0 
                                  ? isBtnInteractive 
                                    ? 'bg-teal-50 text-teal-800 font-bold transition-colors cursor-help hover:bg-teal-100'
                                    : 'bg-slate-50 text-slate-850'
                                  : 'text-slate-300'
                              }`}
                            >
                              {val > 0 ? val : '-'}
                            </td>
                          );
                        })}

                        <td className="p-2 border border-slate-200 text-center font-mono font-bold bg-slate-50 text-slate-900Scale">
                          {row.totalServico}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Matriz Tooltip details trigger */}
            {hoveredCell && hoveredCellBreakdown && (
              <div
                className="absolute z-50 bg-slate-900 text-white p-3.5 rounded-xl shadow-2xl w-48 font-sans border border-slate-800"
                style={{
                  left: `${Math.min(window.innerWidth - 300, Math.max(20, hoveredCell.x - 300))}px`,
                  top: `${hoveredCell.y - 120}px`,
                }}
              >
                <div className="border-b border-slate-850 pb-1 mb-1.5 flex justify-between items-center text-[9px] text-slate-400 font-bold tracking-wider">
                  <span>Detalhamento do Mês</span>
                  <span className="font-mono text-teal-400">{hoveredCell.day}</span>
                </div>
                <p className="font-bold mb-2 text-teal-300 text-[11px]">Serviço: {hoveredCell.service}</p>
                <div className="space-y-1">
                  {hoveredCellBreakdown.map((item, i) => (
                    <div key={i} className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-350">{item.label}:</span>
                      <strong className="font-mono text-teal-200">{item.count}</strong>
                    </div>
                  ))}
                </div>
                <div className="border-t border-slate-850 pt-1.5 mt-2.5 text-[9px] text-slate-400 flex justify-between font-bold">
                  <span>Total Consolidado:</span>
                  <span className="font-mono text-white text-[11px]">{hoveredCell.value}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* -------------------- VIEW C: MÉDIA DE ZERADOS POR MÊS MATRIX -------------------- */}
        {activeTab === 'churn' && (
          <div className="space-y-4">
            {/* Calculation info explaining the rules */}
            <div className="bg-teal-50/40 border border-teal-100 rounded-xl p-3.5 text-xs text-teal-950 space-y-2 shadow-3xs">
              <div className="flex items-center gap-2 mb-1">
                <div className="bg-teal-100/80 text-teal-700 p-1.5 rounded-lg border border-teal-200/60 shrink-0">
                  <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                </div>
                <div>
                  <h4 className="font-bold text-teal-950 text-xs">Como é feito o cálculo?</h4>
                  <p className="text-[10px] text-teal-700 font-medium">Metodologia de acompanhamento consolidado da ociosidade diária.</p>
                </div>
              </div>
              <p className="text-[10.5px] leading-relaxed text-slate-600">
                {zeradosVisao === 'vendedor' ? (
                  <>
                    <strong className="text-teal-950 font-semibold">Visão Vendedor:</strong> Frequência baseada no percentual de dias úteis em que o consultor ficou zerado.
                  </>
                ) : (
                  <>
                    <strong className="text-teal-950 font-semibold">Visão Hierárquica:</strong> Headcount médio diário de consultores ativos com ociosidade diária.
                  </>
                )}
              </p>
            </div>

            {/* Hierarchy Swapper controls */}
            <div className="flex items-center justify-between bg-slate-50/50 p-2 border border-slate-200 rounded-lg">
              <span className="text-xs text-slate-600 font-medium">Controle de Hierarquia da Matriz:</span>
              <div className="flex bg-slate-100 p-0.5 rounded gap-0.5 border">
                {(['vendedor', 'gerencia', 'coordenacao', 'cidade'] as const).map(modo => (
                  <button
                    key={modo}
                    type="button"
                    onClick={() => setZeradosVisao(modo)}
                    className={`py-1 px-3 text-[10px] uppercase font-bold rounded cursor-pointer ${
                      zeradosVisao === modo
                        ? 'bg-white text-teal-700 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {modo}
                  </button>
                ))}
              </div>
            </div>

            {/* Matrix Table */}
            <div className="overflow-x-auto max-h-[480px]">
              <table className="w-full text-left border-collapse border border-slate-200 text-[11px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
                    <th className="p-2.5 border border-slate-200 sticky left-0 bg-slate-100 z-10 w-48">
                      {zeradosVisao === 'vendedor' ? 'Vendedor' : zeradosVisao === 'gerencia' ? 'Gerência' : zeradosVisao === 'coordenacao' ? 'Coordenação' : 'Cidade'}
                    </th>
                    {zeradosVisao === 'vendedor' && (
                      <th className="p-2.5 border border-slate-200 text-xs text-slate-600 text-center">Dias Restantes Exp.</th>
                    )}
                    {zeradosVisao === 'vendedor' && (
                      <th className="p-2.5 border border-slate-200 text-xs text-slate-600">Canal</th>
                    )}
                    {mediaZeradosMatrixData.cols.map(col => (
                      <th key={col.raw} className="px-2 py-1.5 border border-slate-200 text-center font-mono text-[9px] w-24">
                        {col.display}
                      </th>
                    ))}
                    <th className="p-2.5 border border-slate-200 text-center font-bold font-mono">Consolidado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {mediaZeradosMatrixData.rows.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="p-6 text-center text-slate-400">Nenhum registro correspondente ao filtro.</td>
                    </tr>
                  ) : (
                    mediaZeradosMatrixData.rows.map(row => {
                      const isVendedorId = typeof row.vendedorId === 'number';
                      const isSelected = isVendedorId && crossFilters.vendedorId === row.vendedorId;
                      
                      return (
                        <tr
                          key={row.rowKey}
                          onClick={() => {
                            if (isVendedorId) {
                              handleSellerClick(row.vendedorId as number);
                            }
                          }}
                          className={`hover:bg-slate-50 transition-colors ${
                            isVendedorId ? 'cursor-pointer' : ''
                          } ${isSelected ? 'bg-teal-50/45 font-medium' : ''}`}
                        >
                          <td className="p-2 border border-slate-200 sticky left-0 bg-white font-bold text-slate-900 border-r-2 align-middle max-w-[200px] truncate">
                            <div className="flex items-center gap-1.5" title={row.name}>
                              {zeradosVisao === 'vendedor' && <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                              <span>{row.name}</span>
                            </div>
                          </td>
                          {zeradosVisao === 'vendedor' && (
                            <td className="p-2 border border-slate-200 text-center font-mono align-middle">
                              {row.dias_restantes_experiencia !== undefined && row.dias_restantes_experiencia !== null ? (
                                <span className="text-amber-850 font-bold bg-amber-50 border border-amber-100 px-1.5 py-0.5 rounded text-[10px] inline-block">
                                  {row.dias_restantes_experiencia} dias
                                </span>
                              ) : row.status_experiencia === 'EXPERIENCIA' ? (
                                <span className="text-amber-850 font-bold bg-amber-50 border border-amber-100 px-1.5 py-0.5 rounded text-[10px] inline-block">
                                  45 dias
                                </span>
                              ) : (
                                <span className="text-slate-400 font-normal">-</span>
                              )}
                            </td>
                          )}
                          {zeradosVisao === 'vendedor' && (
                            <td className="p-2 border border-slate-200 text-slate-600 align-middle">
                              {row.canal}
                            </td>
                          )}

                          {mediaZeradosMatrixData.cols.map(col => {
                            const val = row.monthlyValues[col.raw] || 0;
                            const pct = row.monthlyPercentages[col.raw] || 0;
                            
                            // Visual color thresholding depending on percentage
                            const isGood = pct < 0.20;
                            const isAvg = pct >= 0.20 && pct <= 0.50;
                            const isBad = pct > 0.50;

                            return (
                              <td
                                key={col.raw}
                                className={`p-2 border border-slate-200 text-center font-mono text-xs ${
                                  isGood ? 'bg-emerald-50/40 text-emerald-800' :
                                  isAvg ? 'bg-amber-50/40 text-amber-800' :
                                  'bg-rose-50/40 text-rose-700 font-semibold'
                                }`}
                              >
                                <span>{val.toFixed(1)}</span>
                                <span className="text-[9px] text-slate-400 font-normal ml-1">
                                  {` (${Math.round(pct * 100)}%)`}
                                </span>
                              </td>
                            );
                          })}

                          <td className="p-2 border border-slate-200 text-center font-mono font-bold bg-slate-50 text-slate-800">
                            <span>{row.consolidado.toFixed(1)}</span>
                            <span className="text-[9px] text-slate-400 font-normal ml-1">
                              {` (${Math.round(row.consolidadoPct * 100)}%)`}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Interactive explanation footer */}
            <div className="bg-slate-50 p-4 border border-slate-200 rounded-xl text-xs space-y-2 font-sans text-slate-700">
              <span className="font-bold text-slate-800">Guia de Cores de Ociosidade (Frequência de Zerado):</span>
              <div className="flex flex-wrap items-center gap-4 text-[10px] pt-1">
                <span className="flex items-center gap-1.5 bg-emerald-50 text-emerald-800 px-2 py-1 rounded border border-emerald-100">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  <strong>Ótimo (&lt; 20%):</strong> Baixa ocorrência de ociosidade, ótima consistência de vendas.
                </span>
                <span className="flex items-center gap-1.5 bg-amber-50 text-amber-900 px-2 py-1 rounded border border-amber-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  <strong>Médio (20% - 50%):</strong> Ociosidade aceitável, mas requer atenção esporádica.
                </span>
                <span className="flex items-center gap-1.5 bg-rose-50 text-rose-800 px-2 py-1 rounded border border-rose-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                  <strong>Alerta (&gt; 50%):</strong> Vendedor/grupo fica zerado na maior parte dos dias úteis.
                </span>
              </div>
            </div>
          </div>
        )}

      </div>

    </div>
  );
}

import { FilterState, ServerData } from '../types';

export interface CrossFilterState {
  vendedorId?: number | null;
  gerencia?: string | null;
  coordenacao?: string | null;
  canal?: string | null;
  cidade?: string | null;
  servico?: string | null;
}

export function isStatusLockIgnored(services: string[]): boolean {
  if (services.length === 0) return false;
  return services.every(s => s === '5G' || s === 'RENOVAÇÃO' || s === 'RENOVACAO');
}

export function getFilteredData(
  dados: ServerData[],
  filters: FilterState,
  crossFilters: CrossFilterState | null = null
): ServerData[] {
  const activeServices = crossFilters?.servico
    ? [crossFilters.servico]
    : filters.servico;
  const isLockIgnored = isStatusLockIgnored(activeServices);

  const result: ServerData[] = [];

  for (let i = 0; i < dados.length; i++) {
    const item = dados[i];

    // 1. Sidebar Dropdowns
    if (filters.gerente.length > 0 && !filters.gerente.includes(item.gerente)) continue;
    if (filters.coordenacao.length > 0 && !filters.coordenacao.includes(item.coordenacao)) continue;
    if (filters.supervisao.length > 0 && (!item.supervisao || !filters.supervisao.includes(item.supervisao))) continue;
    if (filters.lider.length > 0 && (!item.lider || !filters.lider.includes(item.lider))) continue;
    if (filters.consultor.length > 0 && !filters.consultor.includes(item.consultor)) continue;
    if (filters.canal.length > 0 && !filters.canal.includes(item.canal)) continue;
    if (filters.nicho.length > 0 && !filters.nicho.includes(item.nicho)) continue;
    
    const cidadeVal = item.cidade_vendedor || item.cidade;
    if (filters.tipo_cidade.length > 0 && (!cidadeVal || !filters.tipo_cidade.includes(cidadeVal))) continue;
    if (filters.perfil_cidade && filters.perfil_cidade !== 'Todos' && item.tipo_cidade !== filters.perfil_cidade) continue;

    // 2. Experiencia Filter
    const statusExp = (item.status_experiencia || '').trim().toUpperCase();
    if (filters.status_experiencia === 'Experiência' && statusExp !== 'EXPERIENCIA') continue;
    if (filters.status_experiencia === 'Efetivo' && statusExp !== 'EFETIVO') continue;

    // 3. Data Range Constraint
    if (item.data < filters.dataInicial || item.data > filters.dataFinal) continue;

    // 6. Cross-filters
    if (crossFilters) {
      if (crossFilters.vendedorId && item.matricula !== crossFilters.vendedorId) continue;
      if (crossFilters.gerencia && item.gerente !== crossFilters.gerencia) continue;
      if (crossFilters.coordenacao && item.coordenacao !== crossFilters.coordenacao) continue;
      if (crossFilters.canal && item.canal !== crossFilters.canal) continue;
      if (crossFilters.cidade && cidadeVal !== crossFilters.cidade) continue;
    }

    // --- SALES FILTERS ---
    // If a row fails a sales filter, we keep the row (so HC is counted),
    // but we zero out the total_vendas so it doesn't contribute to sales metrics.
    let failSalesFilter = false;

    // 4. Servico Constraint
    if (filters.servico.length > 0 && !filters.servico.includes(item.servico)) {
      failSalesFilter = true;
    }

    // 4.5. Indicador Constraint
    if (!failSalesFilter && filters.indicador && filters.indicador.length > 0 && (!item.indicador || !filters.indicador.includes(item.indicador))) {
      failSalesFilter = true;
    }

    // 5. Status da Venda
    if (!failSalesFilter) {
      const isStatusActiveForService = item.servico === 'INTERNET' || item.servico === 'FWA';
      if (isStatusActiveForService && !isLockIgnored) {
        if (String(item.status_venda).toUpperCase() !== String(filters.status_venda).toUpperCase()) {
          failSalesFilter = true;
        }
      }
    }

    // 7. Agilidade (Processo)
    if (!failSalesFilter) {
      if (filters.agilidade === 'Efetivado') {
        if (item.efetivado_mesmo_dia !== 'SIM') failSalesFilter = true;
      } else if (filters.agilidade === 'Instalado') {
        if (item.instalado_mesmo_dia !== 'SIM') failSalesFilter = true;
      }
    }

    if (failSalesFilter) {
       result.push({
           ...item,
           total_vendas: 0
       });
    } else {
       result.push(item);
    }
  }

  return result;
}

export function getDateRangeList(startDateStr: string, endDateStr: string): string[] {
  const list: string[] = [];
  const start = new Date(startDateStr + 'T00:00:00');
  const end = new Date(endDateStr + 'T00:00:00');
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return [];

  let curr = new Date(start);
  while (curr <= end) {
    list.push(curr.toISOString().split('T')[0]);
    curr.setDate(curr.getDate() + 1);
  }
  return list;
}

export function formatPortugueseDate(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  if (isNaN(date.getTime())) return dateStr;
  const day = String(date.getDate()).padStart(2, '0');
  const weekdays = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const weekDayStr = weekdays[date.getDay()];
  return `${day} - ${weekDayStr}`;
}

export function getPreviousDateStr(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() - 1);
  return d.toISOString().split('T')[0];
}

export const HOLIDAYS = [
  { data: '2026-06-04', nome: 'Corpus Christi' },
  { data: '2026-06-11', nome: 'Feriado Municipal' }
];

export function isHoliday(dateStr: string): boolean {
  return HOLIDAYS.some(h => h.data === dateStr);
}

export function getBusinessDaysCount(startStr: string, endStr: string, excludeHolidays: boolean): number {
  const start = new Date(startStr + 'T00:00:00');
  const end = new Date(endStr + 'T00:00:00');
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0;
  
  let count = 0;
  let current = new Date(start);
  
  while (current <= end) {
    const dayOfWeek = current.getDay();
    const formatted = current.toISOString().split('T')[0];
    
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const isHolidayDay = isHoliday(formatted);
    
    if (!isWeekend) {
      if (!(excludeHolidays && isHolidayDay)) {
        count++;
      }
    }
    
    current.setDate(current.getDate() + 1);
  }
  return count;
}

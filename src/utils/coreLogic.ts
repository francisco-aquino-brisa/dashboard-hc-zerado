import { ServerData } from '../types';

/**
 * fn_FiltroDiaUtil():
 * Lógica: Retorna apenas os registros onde flag_feriado != 'SIM'.
 */
export function fn_FiltroDiaUtil(dados: ServerData[]): ServerData[] {
  return dados.filter(item => {
    const isHoliday = item.flag_feriado === 'SIM' || item.flag_feriado === 'Sim';
    return !isHoliday;
  });
}

/**
 * fn_SomaVendas(entidade, periodo):
 * Lógica: SUM(total_vendas) agrupado pela entidade e período passados como parâmetro.
 * Returns a dictionary mapping entity keys to their total sum.
 */
export function fn_SomaVendas(
  dados: ServerData[],
  groupByField: keyof ServerData | ((item: ServerData) => string),
  periodStr?: string | string[]
): { [key: string]: number } {
  const filtered = periodStr 
    ? dados.filter(item => {
        if (Array.isArray(periodStr)) {
          return periodStr.includes(item.data);
        }
        return item.data === periodStr;
      })
    : dados;

  const result: { [key: string]: number } = {};
  filtered.forEach(item => {
    let key = '';
    if (typeof groupByField === 'function') {
      key = groupByField(item);
    } else {
      key = String(item[groupByField] ?? '');
    }
    result[key] = (result[key] || 0) + (item.total_vendas || 0);
  });
  return result;
}

/**
 * fn_Total_HC_Ativos():
 * Lógica: COUNT(DISTINCT documento_hc) onde situacao == 'ATIVO'.
 */
export function fn_Total_HC_Ativos(dados: ServerData[]): number {
  const activeDocs = new Set<string>();
  dados.forEach(item => {
    if (item.situacao === 'ATIVO') {
      const doc = item.documento_hc ? String(item.documento_hc) : `CPF-${item.matricula}`;
      activeDocs.add(doc);
    }
  });
  return activeDocs.size;
}

/**
 * fn_HC_Zerados_Diario(data):
 * Lógica: Aplicar fn_FiltroDiaUtil(). Retornar COUNT(DISTINCT documento_hc) do grupo gerado por fn_Total_HC_Ativos() cuja fn_SomaVendas(documento_hc, data) == 0.
 */
export function fn_HC_Zerados_Diario(dados: ServerData[], targetDate: string): number {
  const workingData = fn_FiltroDiaUtil(dados);
  
  // Find distinct active employees present on targetDate
  const activeSellersOnDate = new Set<string>();
  const activeSellersWithSales = new Set<string>();

  workingData.forEach(item => {
    if (item.situacao === 'ATIVO' && item.data === targetDate) {
      const doc = item.documento_hc ? String(item.documento_hc) : `CPF-${item.matricula}`;
      activeSellersOnDate.add(doc);
      if (item.total_vendas > 0) {
        activeSellersWithSales.add(doc);
      }
    }
  });

  let zeroSalesCount = 0;
  activeSellersOnDate.forEach(doc => {
    if (!activeSellersWithSales.has(doc)) {
      zeroSalesCount++;
    }
  });

  return zeroSalesCount;
}

/**
 * fn_MaxDiasUteis():
 * Lógica: Aplicar fn_FiltroDiaUtil(). Retornar MAX(dias_uteis_acumulado).
 */
export function fn_MaxDiasUteis(dados: ServerData[]): number {
  const workingData = fn_FiltroDiaUtil(dados);
  if (workingData.length === 0) return 0;
  return workingData.reduce((max, r) => Math.max(max, r.dias_uteis_acumulado || 0), 0);
}

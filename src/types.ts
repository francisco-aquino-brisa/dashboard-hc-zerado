export interface ServerData {
  data: string;
  servico: string;
  status_venda: string;
  total_vendas: number;
  consultor_vendeu?: string | boolean;
  efetivado_mesmo_dia?: string;
  instalado_mesmo_dia?: string;

  // Consultant Info (RH and Identificação)
  hash_user?: string;
  consultor: string;
  documento_hc?: string;
  matricula: number;
  email?: string;
  cargo: string;
  situacao: string;
  indicador?: string;
  admissao?: string;

  // Hierarchy and Leadership
  setor?: string;
  gerenciaexecutiva?: string;
  gerente: string;
  coordenacao: string;
  coordenador?: string;
  supervisao?: string;
  lider?: string;

  // Geography and Location
  cidade_vendedor?: string;
  uf_cidade_vendedor?: string;
  id_cidade_vendedor?: string;
  tipo_cidade: string;
  nicho: string;
  canal: string;

  // Vacation and Experience Control
  data_inicio_ferias?: string;
  data_fim_ferias?: string;
  dias_restantes_ferias?: number;
  status_experiencia: string;
  data_fim_experiencia?: string;
  dias_restantes_experiencia?: number;

  // Temporal and Productivity Data
  dias_trabalhado: number;
  dias_uteis_acumulado: number;
  flag_feriado?: string;
  dia_semana_num?: number;
  nome_dia_semana?: string;

  // For compatibility
  cidade?: string;
}

export interface Holiday {
  data: string; // YYYY-MM-DD
  nome: string;
}

export interface QuintilItem {
  matricula: number;
  mes: string;
  quintil: 1 | 2 | 3 | 4 | 5;
}

export interface FilterState {
  dataInicial: string;
  dataFinal: string;
  feriado: 'Sim' | 'Não' | 'Todos';
  gerente: string[];
  coordenacao: string[];
  supervisao: string[];
  lider: string[];
  consultor: string[];
  canal: string[];
  nicho: string[];
  servico: string[];
  indicador: string[];
  status_venda: string;
  tipo_cidade: string[];
  perfil_cidade: 'Todos' | 'FTTH' | 'HIBRIDA' | '5G ONLY';
  status_experiencia: 'Todos' | 'Efetivo' | 'Experiência';
  agilidade: 'Todos' | 'Efetivado' | 'Instalado';
}

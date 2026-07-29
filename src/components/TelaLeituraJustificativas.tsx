import React, { useState, useEffect, useMemo } from 'react';
import { 
  User, Calendar, FileText, CheckCircle2, AlertCircle, XCircle,
  Search, Building, X, Paperclip, ChevronDown, ChevronUp, Check, 
  Download, RefreshCw, ClipboardList
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { FilterState, ServerData } from '../types';

interface TelaLeituraJustificativasProps {
  dados: ServerData[];
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
}

interface JustificationItem {
  matricula: number;
  data_ocorrencia: string;
  categoria: string;
  motivo: string;
  comprovante_nome?: string;
  comprovante_tamanho?: string;
  status: 'Em Análise' | 'Aprovado' | 'Rejeitado';
  observacao_lider?: string;
  criado_em?: string;
  atualizado_em?: string;
}

const CATEGORIES = [
  "FALTA DE ESTOQUE",
  "FALTA DE ABORDAGEM",
  "FALTA DE LEAD",
  "PROBLEMA SISTEMICO",
  "TREINAMENTO",
  "AUSENCIA",
  "FERIAS",
  "ATESTADO MEDICO",
  "CLIMA",
  "PRECO DA CONCORRENCIA",
  "FERIADO"
];

export default function TelaLeituraJustificativas({
  dados,
  filters,
}: TelaLeituraJustificativasProps) {
  // ==========================================
  // ESTADOS
  // ==========================================
  const [justificationsList, setJustificationsList] = useState<JustificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'Todos' | 'Em Análise' | 'Aprovado' | 'Rejeitado'>('Todos');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');

  // ==========================================
  // BUSCA DE DADOS E CRUZAMENTO
  // ==========================================
  const fetchJustifications = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/justificativas`);
      if (res.ok) {
        const data = await res.json();
        setJustificationsList(data || []);
      }
    } catch (e) {
      console.error("Erro ao buscar as justificativas:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJustifications();
  }, []);

  // Cria um "dicionário" rápido dos consultores baseado na base global
  const employeeMetadata = useMemo(() => {
    const map = new Map<number, any>();
    if (dados && Array.isArray(dados)) {
      dados.forEach(row => {
        if (row.matricula && !map.has(row.matricula)) {
          map.set(row.matricula, {
            name: row.consultor || "Consultor Desconhecido",
            cargo: row.cargo || "Promotor de Vendas",
            cidade: row.cidade || row.cidade_vendedor || row.tipo_cidade || "Não informada",
            coordenacao: row.coordenacao || "Geral",
            gerente: row.gerente || "Não informado",
            canal: row.canal || "Não informado",
            supervisao: row.supervisao || "Não informado",
            lider: row.lider || "Não informado",
            nicho: row.nicho || "Não informado"
          });
        }
      });
    }
    return map;
  }, [dados]);

  // ==========================================
  // FILTROS
  // ==========================================
  const filteredCategories = useMemo(() => {
    if (!categorySearch.trim()) return CATEGORIES;
    return CATEGORIES.filter(cat => cat.toLowerCase().includes(categorySearch.toLowerCase()));
  }, [categorySearch]);

  const filteredJustifications = useMemo(() => {
    return justificationsList.map(item => {
      const cleanDate = item.data_ocorrencia.includes('T') ? item.data_ocorrencia.split('T')[0] : item.data_ocorrencia;
      const meta = employeeMetadata.get(item.matricula) || {
        name: `Consultor (${item.matricula})`, cidade: "-", coordenacao: "-", gerente: "-", canal: "-", supervisao: "-", lider: "-", nicho: "-"
      };
      return { ...item, data_ocorrencia: cleanDate, empInfo: meta };
    }).filter(item => {
      // 1. Filtro de Status Local
      if (statusFilter !== 'Todos' && item.status !== statusFilter) return false;
      // 2. Filtro de Categoria Local
      if (selectedCategories.length > 0 && !selectedCategories.includes(item.categoria)) return false;
      
      // 3. FILTROS GLOBAIS
      if (filters.dataInicial && item.data_ocorrencia < filters.dataInicial) return false;
      if (filters.dataFinal && item.data_ocorrencia > filters.dataFinal) return false;
      if (filters.gerente?.length > 0 && !filters.gerente.includes(item.empInfo.gerente)) return false;
      if (filters.coordenacao?.length > 0 && !filters.coordenacao.includes(item.empInfo.coordenacao)) return false;
      if (filters.supervisao?.length > 0 && !filters.supervisao.includes(item.empInfo.supervisao)) return false;
      if (filters.lider?.length > 0 && !filters.lider.includes(item.empInfo.lider)) return false;
      if (filters.consultor?.length > 0 && !filters.consultor.includes(item.empInfo.name)) return false;
      if (filters.canal?.length > 0 && !filters.canal.includes(item.empInfo.canal)) return false;
      if (filters.nicho?.length > 0 && !filters.nicho.includes(item.empInfo.nicho)) return false;

      return true;
    });
  }, [justificationsList, employeeMetadata, statusFilter, selectedCategories, filters]);

  // Formata Data "YYYY-MM-DD" para "DD/MM/YYYY"
  const formatFriendlyDate = (dateStr: string) => {
    try {
      const [year, month, day] = dateStr.split('-');
      return `${day}/${month}/${year}`;
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-4 animate-fade-in" id="tela-leitura-justificativas">
      
      {/* ==========================================
          CABEÇALHO E FILTROS (TOPO)
          ========================================== */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
        
        {/* Título */}
        <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
          <div className="p-2.5 bg-teal-50 text-teal-600 rounded-xl">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-extrabold text-lg tracking-tight text-slate-900">
              Relatório de Justificativas Recebidas
            </h2>
            <p className="text-xs text-slate-500">Acompanhamento e leitura das ociosidades reportadas pela equipe.</p>
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="flex items-center gap-3 self-start md:self-auto w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
            {/* Abas de Status */}
            <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200 shrink-0">
              {[
                { value: 'Todos', label: 'Todos' },
                { value: 'Em Análise', label: 'Pendente Gestor' },
                { value: 'Aprovado', label: 'Aprovados' },
                { value: 'Rejeitado', label: 'Rejeitados' }
              ].map(tab => (
                <button
                  key={tab.value}
                  onClick={() => setStatusFilter(tab.value as any)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                    statusFilter === tab.value 
                      ? 'bg-slate-700 text-white shadow-xs' 
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button 
              onClick={fetchJustifications}
              disabled={loading}
              className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 h-[34px] shrink-0"
              title="Atualizar dados do banco"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-teal-600 ${loading ? 'animate-spin' : ''}`} />
              Sincronizar
            </button>
          </div>

          {/* Filtro de Categoria Suspenso */}
          <div className="flex flex-col gap-1 w-full md:w-auto">
            <div className="relative">
              <button
                type="button"
                onClick={() => setCategoryDropdownOpen(!categoryDropdownOpen)}
                className={`flex items-center justify-between gap-2 border rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer w-full md:w-64 text-left h-[36px] ${
                  categoryDropdownOpen || selectedCategories.length > 0
                    ? 'bg-teal-50 border-teal-300 text-teal-900 ring-2 ring-teal-100'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <span className="truncate">
                  {selectedCategories.length === 0
                    ? 'Filtrar Categorias...'
                    : selectedCategories.length === 1
                    ? selectedCategories[0]
                    : `${selectedCategories.length} categorias sel.`}
                </span>
                {categoryDropdownOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}
              </button>

              {categoryDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => { setCategoryDropdownOpen(false); setCategorySearch(''); }} />
                  <div className="absolute right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg z-30 p-3 w-full md:min-w-[260px] flex flex-col gap-2">
                    <div className="relative flex items-center bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus-within:border-teal-400">
                      <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        placeholder="Buscar categoria..."
                        value={categorySearch}
                        onChange={(e) => setCategorySearch(e.target.value)}
                        className="w-full bg-transparent border-none p-0 ml-1.5 text-xs text-slate-700 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center justify-between px-1 text-[11px] font-bold pb-1 border-b border-slate-100">
                      <button onClick={() => setSelectedCategories([...CATEGORIES])} className="text-teal-600 hover:underline">Todos</button>
                      <button onClick={() => setSelectedCategories([])} className="text-slate-500 hover:underline">Limpar</button>
                    </div>
                    <div className="max-h-56 overflow-y-auto flex flex-col gap-1 pr-1 custom-scrollbar">
                      {filteredCategories.map(cat => {
                        const isSelected = selectedCategories.includes(cat);
                        return (
                          <button
                            key={cat}
                            onClick={() => {
                              if (isSelected) setSelectedCategories(prev => prev.filter(c => c !== cat));
                              else setSelectedCategories(prev => [...prev, cat]);
                            }}
                            className={`w-full text-left px-3 py-2 text-xs rounded-lg transition-colors flex items-center justify-between cursor-pointer ${
                              isSelected ? 'bg-teal-50 text-teal-700 font-bold' : 'text-slate-600 hover:bg-slate-50 font-medium'
                            }`}
                          >
                            <span className="truncate">{cat}</span>
                            {isSelected && <Check className="w-3.5 h-3.5 text-teal-600 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ==========================================
          CORPO: LISTA DE CARTÕES
          ========================================== */}
      <div className="space-y-4">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 flex flex-col items-center justify-center text-slate-400 gap-3">
            <RefreshCw className="w-6 h-6 text-teal-600 animate-spin" />
            <span className="text-xs font-semibold">Carregando relatório do servidor...</span>
          </div>
        ) : filteredJustifications.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
            <FileText className="w-8 h-8 text-slate-300" />
            <div>
              <p className="text-sm font-bold text-slate-700">Nenhum registro encontrado</p>
              <p className="text-xs text-slate-400 mt-1">Ajuste os filtros acima para ver as justificativas.</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredJustifications.map((item) => {
              const meta = item.empInfo;
              const initials = meta.name.split(' ').slice(0, 2).map((p:string) => p[0]).join('').toUpperCase();
              
              // Setup category coloring
              let categoryColorClass = "bg-slate-100 text-slate-700 border-slate-200";
              const catUpper = item.categoria.toUpperCase();
              if (catUpper.includes("ATESTADO")) categoryColorClass = "bg-purple-50 text-purple-700 border-purple-200";
              else if (catUpper.includes("ESTOQUE")) categoryColorClass = "bg-amber-50 text-amber-700 border-amber-200";
              else if (catUpper.includes("SISTEMICO") || catUpper.includes("SISTÊMICO")) categoryColorClass = "bg-sky-50 text-sky-700 border-sky-200";
              else if (catUpper.includes("TREINAMENTO")) categoryColorClass = "bg-indigo-50 text-indigo-700 border-indigo-200";
              else if (catUpper.includes("AUSENCIA") || catUpper.includes("AUSÊNCIA")) categoryColorClass = "bg-rose-50 text-rose-700 border-rose-200";
              else if (catUpper.includes("FERIAS") || catUpper.includes("FÉRIAS") || catUpper.includes("FERIADO")) categoryColorClass = "bg-emerald-50 text-emerald-700 border-emerald-200";
              else if (catUpper.includes("CLIMA")) categoryColorClass = "bg-cyan-50 text-cyan-700 border-cyan-200";
              else if (catUpper.includes("LEAD") || catUpper.includes("ABORDAGEM")) categoryColorClass = "bg-orange-50 text-orange-700 border-orange-200";
              else if (catUpper.includes("CONCORRENCIA") || catUpper.includes("CONCORRÊNCIA")) categoryColorClass = "bg-red-50 text-red-700 border-red-200";

              return (
                <div key={`${item.matricula}_${item.data_ocorrencia}`} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-4">
                  
                  {/* Cabeçalho do Cartão */}
                  <div className="flex justify-between items-start border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 font-bold text-sm shrink-0">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-display font-bold text-slate-800 text-sm truncate" title={meta.name}>{meta.name}</h4>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-0.5">
                          <span className="bg-slate-100 px-1.5 py-0.5 rounded font-mono font-semibold">{item.matricula}</span>
                          <span>•</span>
                          <span className="truncate" title={meta.gerente}><Building className="w-3 h-3 inline mr-0.5"/>{meta.gerente}</span>
                        </div>
                      </div>
                    </div>
                    
                    {/* Status Badge */}
                    <div className="shrink-0 flex flex-col items-end gap-1.5">
                      {item.status === 'Aprovado' ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-1 rounded-full border border-emerald-200 uppercase">
                          <CheckCircle2 className="w-3 h-3" /> Aprovado
                        </span>
                      ) : item.status === 'Rejeitado' ? (
                        <span className="inline-flex items-center gap-1 bg-rose-50 text-rose-700 text-[10px] font-bold px-2 py-1 rounded-full border border-rose-200 uppercase">
                          <XCircle className="w-3 h-3" /> Rejeitado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 text-[10px] font-bold px-2 py-1 rounded-full border border-amber-200 uppercase">
                          <AlertCircle className="w-3 h-3" /> Pendente Gestor
                        </span>
                      )}
                      <span className="text-[10px] font-mono text-slate-400 bg-slate-50 px-2 py-0.5 rounded border border-slate-100 flex items-center gap-1">
                        <Calendar className="w-3 h-3"/> {formatFriendlyDate(item.data_ocorrencia)}
                      </span>
                    </div>
                  </div>

                  {/* Corpo do Cartão: Justificativa */}
                  <div className="space-y-3">
                    {/* 🚀 CORRIGIDO: Agora usa a variável de classe certa definida acima */}
                    <span className={`inline-block px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border ${categoryColorClass}`}>
                      {item.categoria}
                    </span>
                    <p className="text-xs text-slate-600 bg-slate-50/70 p-3 rounded-lg border border-slate-100 leading-relaxed">
                      {item.motivo}
                    </p>
                    {item.comprovante_nome && (
                      <div className="flex items-center gap-2 border border-slate-100 rounded-lg p-2 bg-white max-w-max">
                        <Paperclip className="w-4 h-4 text-slate-400" />
                        <span className="text-xs font-semibold text-slate-700 truncate max-w-[200px]">{item.comprovante_nome}</span>
                        <button className="text-teal-600 hover:text-teal-700 p-1 bg-teal-50 hover:bg-teal-100 rounded ml-2 transition-colors">
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Parecer do Líder (Se houver) */}
                  {item.observacao_lider && (
                    <div className="mt-2 border-t border-slate-100 pt-3">
                      <div className="bg-blue-50/50 border border-blue-100/50 rounded-lg p-3">
                        <p className="text-[10px] font-bold text-blue-800 uppercase flex items-center gap-1.5 mb-1.5">
                          <User className="w-3 h-3" /> Parecer do Gestor
                        </p>
                        <p className="text-xs text-blue-900/80 italic">"{item.observacao_lider}"</p>
                      </div>
                    </div>
                  )}

                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

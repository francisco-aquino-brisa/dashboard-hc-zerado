import React, { useState, useEffect, useMemo } from 'react';
import { 
  User, Calendar, FileText, Upload, CheckCircle2, AlertCircle, 
  Trash2, Search, Building, Save, X, Paperclip, ChevronRight, 
  Info, Sparkles, Filter, Check, Edit2, ClipboardCheck, ChevronDown,
  Settings
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { FilterState, ServerData } from '../types';
import { isStatusLockIgnored, getDateRangeList, isHoliday } from '../utils/filterEngine';

// ==========================================
// TYPES DEFINITIONS
// ==========================================

export interface JustificationDetail {
  reason: string;
  fileName?: string;
  fileSize?: string;
  timestamp: string;
  category: string;
  status?: 'Em Análise' | 'Aprovado' | 'Rejeitado';
  leaderObservation?: string;
}

export interface ZeroedDay {
  dateStr: string;
  services: string[];
  justification?: JustificationDetail;
}

export interface ZeroedEmployee {
  matricula: number;
  name: string;
  cargo: string;
  cidade: string;
  coordenacao: string;
  days: ZeroedDay[];
}

export interface AdminRules {
  servicos_obrigatorios: string;
  status_venda_obrigatorio: string;
  agilidade_obrigatoria: string;
}

interface TelaJustificativaHCProps {
  dados: ServerData[];
  filters: any; // Flexibilizado para evitar conflitos de tipagem
  setFilters: any;
}

const REASON_CATEGORIES = [
  "Falta de Estoque",
  "Falta de Abordagem",
  "Falta de Lead",
  "Problema Sistêmico",
  "Treinamento",
  "Ausência",
  "Férias",
  "Atestado Médico",
  "Clima",
  "Preço da Concorrência",
  "Feriado"
];

function formatFullDate(dateStr: string): string {
  try {
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', weekday: 'short' })
      .replace('.', '')
      .toUpperCase();
  } catch (e) {
    return dateStr;
  }
}

// ==========================================
// SUB-COMPONENT: EmployeeRow
// ==========================================
interface EmployeeRowProps {
  employee: ZeroedEmployee;
  onJustifyClick: (employee: ZeroedEmployee, day: ZeroedDay) => void;
}

export function EmployeeRow({ employee, onJustifyClick }: EmployeeRowProps) {
  const initials = useMemo(() => {
    const parts = employee.name.split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return employee.name.substring(0, 2).toUpperCase();
  }, [employee.name]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs hover:shadow-xs transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="flex items-center gap-3 w-full lg:w-auto lg:min-w-[260px] lg:max-w-sm shrink-0 border-b lg:border-b-0 border-slate-100 pb-3 lg:pb-0">
        <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200/60 flex items-center justify-center text-slate-600 font-bold text-xs shrink-0 shadow-3xs">
          {initials}
        </div>
        <div className="min-w-0">
          <h4 className="font-display font-extrabold text-slate-800 text-sm tracking-tight truncate leading-tight" title={employee.name}>
            {employee.name}
          </h4>
          <div className="flex flex-col mt-0.5 space-y-0.5 text-[10px] font-medium text-slate-500">
            <span className="text-slate-400 font-mono">
              Matrícula: <strong className="text-slate-600 font-bold">{employee.matricula}</strong>
            </span>
            <span className="truncate" title={employee.cargo}>
              Cargo: <strong className="text-slate-600">{employee.cargo}</strong>
            </span>
            <span className="truncate flex items-center gap-1 text-slate-400" title={`${employee.cidade} - ${employee.coordenacao}`}>
              <Building className="w-3 h-3 text-slate-300 shrink-0" />
              <span>{employee.cidade} / {employee.coordenacao}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto pb-1 -mb-1 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
        <div className="flex gap-3 min-w-max">
          {employee.days.map((day) => {
            const isJustified = !!day.justification;
            return (
              <div 
                key={day.dateStr} 
                className={`w-52 shrink-0 border rounded-xl p-3 flex flex-col justify-between h-[115px] transition-all ${
                  isJustified 
                    ? day.justification?.status === 'Aprovado' ? 'bg-emerald-50/20 border-emerald-200/80 shadow-3xs'
                    : day.justification?.status === 'Rejeitado' ? 'bg-rose-50/10 border-rose-200/80 shadow-3xs'
                    : 'bg-amber-50/15 border-amber-200/80 shadow-3xs'
                    : 'bg-slate-50/50 border-slate-200/80 hover:bg-slate-50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Calendar className={`w-3.5 h-3.5 ${
                      isJustified
                        ? day.justification?.status === 'Aprovado' ? 'text-emerald-500'
                        : day.justification?.status === 'Rejeitado' ? 'text-rose-500'
                        : 'text-amber-500'
                        : 'text-slate-400'
                    }`} />
                    <span className="text-[11px] font-bold text-slate-700">{formatFullDate(day.dateStr)}</span>
                  </div>

                  {isJustified ? (
                    day.justification?.status === 'Aprovado' ? (
                      <span className="inline-flex items-center gap-0.5 bg-emerald-100 text-emerald-800 text-[8.5px] font-bold px-1.5 py-0.5 rounded-full border border-emerald-200 uppercase">
                        <Check className="w-2.5 h-2.5 stroke-[3]" /><span>Aprovado</span>
                      </span>
                    ) : day.justification?.status === 'Rejeitado' ? (
                      <span className="inline-flex items-center gap-0.5 bg-rose-100 text-rose-800 text-[8.5px] font-bold px-1.5 py-0.5 rounded-full border border-rose-200 uppercase">
                        <X className="w-2.5 h-2.5" /><span>Rejeitado</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 bg-amber-100 text-amber-800 text-[8.5px] font-bold px-1.5 py-0.5 rounded-full border border-amber-200 uppercase">
                        <Info className="w-2.5 h-2.5" /><span>Análise</span>
                      </span>
                    )
                  ) : (
                    <span className="inline-flex items-center gap-0.5 bg-rose-50 text-rose-700 text-[8.5px] font-bold px-1.5 py-0.5 rounded-full border border-rose-100 uppercase">
                      <AlertCircle className="w-2.5 h-2.5" /><span>Pendente</span>
                    </span>
                  )}
                </div>

                <div className="my-1.5">
                  <div className="flex flex-wrap gap-1">
                    {day.services.map((serv) => {
                      const colorClass = 
                        serv === 'INTERNET' || serv === 'Internet' ? 'bg-teal-50 text-teal-700 border-teal-100' :
                        serv === 'FWA' ? 'bg-amber-50 text-amber-700 border-amber-100' :
                        'bg-indigo-50 text-indigo-700 border-indigo-100';

                      return (
                        <span key={serv} className={`text-[8.5px] font-bold uppercase px-1.5 py-0.5 rounded border shrink-0 ${colorClass}`}>
                          {serv}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-1.5 border-t border-slate-100/80 flex items-center justify-between">
                  {isJustified ? (
                    <p className="text-[10px] text-emerald-600 font-medium truncate max-w-[100px]" title={day.justification?.reason}>
                      {day.justification?.category}
                    </p>
                  ) : (
                    <p className="text-[9px] text-slate-400 font-mono leading-none">Ref: HC Zerado</p>
                  )}

                  <button
                    onClick={() => onJustifyClick(employee, day)}
                    type="button"
                    className={`text-[10px] font-extrabold px-2.5 py-1 rounded-md transition-all cursor-pointer flex items-center gap-1 ${
                      isJustified ? 'text-teal-600 bg-white border border-teal-200 hover:bg-teal-50' : 'text-white bg-teal-600 hover:bg-teal-700 shadow-3xs hover:shadow-2xs'
                    }`}
                  >
                    {isJustified ? (<><Edit2 className="w-2.5 h-2.5" /><span>Editar</span></>) : (<><FileText className="w-2.5 h-2.5" /><span>Justificar</span></>)}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// SUB-COMPONENT: JustificationModal
// ==========================================
interface JustificationModalProps {
  employee: ZeroedEmployee | null;
  day: ZeroedDay | null;
  onClose: () => void;
  onSave: (reason: string, category: string, file: File | null, fileNameMock?: string, status?: 'Em Análise' | 'Aprovado' | 'Rejeitado', leaderObservation?: string) => void;
}

export function JustificationModal({ employee, day, onClose, onSave }: JustificationModalProps) {
  const [reason, setReason] = useState('');
  const [category, setCategory] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mockFileName, setMockFileName] = useState<string>('');
  const [dragActive, setDragActive] = useState(false);
  const [status, setStatus] = useState<'Em Análise' | 'Aprovado' | 'Rejeitado'>('Em Análise');
  const [leaderObservation, setLeaderObservation] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (day?.justification) {
      setReason(day.justification.reason);
      setCategory(day.justification.category);
      if (day.justification.fileName) setMockFileName(day.justification.fileName);
      setStatus(day.justification.status || 'Em Análise');
      setLeaderObservation(day.justification.leaderObservation || '');
    } else {
      setReason(''); setCategory(''); setSelectedFile(null); setMockFileName('');
      setStatus('Em Análise'); setLeaderObservation('');
    }
    setFormError(null); 
  }, [day]);

  if (!employee || !day) return null;

  const handleTemplateClick = (tmpl: string) => {
    setCategory(tmpl);
    if (formError) setFormError(null); 
  };

  const handleDrag = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setDragActive(e.type === "dragenter" || e.type === "dragover"); };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation(); setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]); setMockFileName(e.dataTransfer.files[0].name);
    }
  };
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]); setMockFileName(e.target.files[0].name);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!category) return setFormError("⚠️ Por favor, selecione uma Categoria na lista acima antes de salvar.");
    if (!reason.trim() || reason.trim().length < 15) return setFormError("⚠️ Por favor, descreva o motivo detalhadamente (mínimo de 15 caracteres).");
    setFormError(null); 
    onSave(reason, category, selectedFile, mockFileName, status, leaderObservation);
  };

  const initials = employee.name.split(' ').slice(0,2).map(n => n[0]).join('').toUpperCase();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs animate-fade-in" id="justification-modal-container">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[550px] overflow-hidden flex flex-col max-h-[95vh]">
        <div className="px-6 pt-5 pb-4 flex items-start justify-between shrink-0 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-teal-600 uppercase tracking-widest mb-1">
              <ClipboardCheck className="w-3.5 h-3.5" /><span>Registrador Justificativa</span>
            </div>
            <h3 className="font-display font-bold text-slate-900 text-[17px]">Justificativa de Ociosidade • {formatFullDate(day.dateStr)}</h3>
          </div>
          <button onClick={onClose} type="button" className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-1.5 rounded-lg transition-colors cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-4 space-y-5 custom-scrollbar">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-4">
            <div className="w-11 h-11 rounded-full bg-blue-100 flex items-center justify-center text-blue-800 font-extrabold text-sm shrink-0">{initials}</div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-slate-800 leading-tight truncate uppercase tracking-tight">{employee.name}</p>
              <p className="text-xs text-slate-500 leading-normal truncate mt-0.5 font-medium">Matrícula: {employee.matricula} | Cidade: {employee.cidade}</p>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">Serviços que Zeraram:</span>
                {day.services.map(s => <span key={s} className="bg-slate-100 border border-slate-200 text-slate-600 text-[9px] font-extrabold px-2 py-0.5 rounded uppercase tracking-wider">{s}</span>)}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-widest">Categorias Frequentes (Clique para aplicar)</label>
            <div className="flex flex-wrap gap-2">
              {REASON_CATEGORIES.map((tmpl) => (
                <button
                  key={tmpl} type="button" onClick={() => handleTemplateClick(tmpl)}
                  className={`text-[11px] font-semibold px-3 py-1.5 rounded-full border transition-all cursor-pointer ${category === tmpl ? 'bg-white border-teal-500 text-teal-700 font-bold shadow-3xs ring-1 ring-teal-500' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-800'}`}
                >{tmpl}</button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-widest">Categoria <span className="text-red-500">*</span></label>
            <input type="text" readOnly value={category} placeholder="Nenhuma categoria selecionada. Escolha acima." className="w-full bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold px-3.5 py-2.5 text-teal-700 placeholder-slate-400 cursor-not-allowed focus:outline-none" required />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-widest">Descreva o Motivo da Ociosidade <span className="text-red-500">*</span></label>
            <textarea
              value={reason} onChange={(e) => { setReason(e.target.value); if (formError) setFormError(null); }}
              placeholder="Descreva detalhadamente o motivo pelo qual o colaborador zerou vendas no dia selecionado..." rows={4} maxLength={400}
              className={`w-full bg-white border rounded-lg text-sm p-3 text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 ${formError && reason.length < 15 ? 'border-red-400 focus:border-red-500 focus:ring-red-500 bg-red-50/30' : 'border-slate-200 focus:border-teal-500 focus:ring-teal-500'}`} required
            ></textarea>
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono pt-0.5">
              <span>Mínimo recomendado: 30 caracteres</span>
              <span className={reason.length < 15 ? 'text-red-400' : 'text-teal-600'}>{reason.length} / 400 caracteres</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-widest">Anexar Comprovante (Opcional)</label>
            <div 
              className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${dragActive ? 'border-teal-500 bg-teal-50/20' : mockFileName ? 'border-emerald-300 bg-emerald-50/10' : 'border-slate-200 hover:border-slate-300 bg-white'}`}
              onDragEnter={handleDrag} onDragOver={handleDrag} onDragLeave={handleDrag} onDrop={handleDrop}
            >
              <input id="file-upload" type="file" className="hidden" onChange={handleFileChange} accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" />
              {mockFileName ? (
                <div className="flex flex-col items-center justify-center gap-1 animate-fade-in">
                  <div className="bg-emerald-100 text-emerald-700 p-2 rounded-full mb-1"><Paperclip className="w-4 h-4" /></div>
                  <p className="text-xs font-bold text-slate-700 truncate max-w-[280px]">{mockFileName}</p>
                  <button type="button" onClick={(e) => { e.stopPropagation(); setMockFileName(''); setSelectedFile(null); }} className="mt-2 text-[10px] font-bold text-red-500 hover:text-red-700 bg-red-50 px-3 py-1 rounded-md transition-colors">Remover</button>
                </div>
              ) : (
                <label htmlFor="file-upload" className="flex flex-col items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-5 h-5 text-slate-400 mb-1" />
                  <p className="text-xs font-bold text-slate-700">Arraste o comprovante aqui ou <span className="text-teal-600 underline hover:text-teal-700">procure no computador</span></p>
                  <p className="text-[10px] text-slate-400 font-medium">Formatos suportados: PDF, PNG, JPG, DOCX (Máx.: 5MB)</p>
                </label>
              )}
            </div>
          </div>

          <div className="pt-2 space-y-4">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-600 uppercase tracking-widest">
              <User className="w-4 h-4" /><span>Painel de Avaliação do Líder (Gestor)</span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-widest">Status da Ocorrência <span className="text-red-500">*</span></label>
                <div className="relative">
                  <select value={status} onChange={(e) => setStatus(e.target.value as any)} className="w-full bg-white border border-slate-200 rounded-lg text-sm px-3.5 py-2.5 text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 appearance-none cursor-pointer pr-8 font-medium">
                    <option value="Em Análise">🕒 Em Análise</option>
                    <option value="Aprovado">✅ Aprovado</option>
                    <option value="Rejeitado">❌ Rejeitado</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-500"><ChevronDown className="w-4 h-4 text-slate-400" /></div>
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-widest">Tratativa / Observação do Líder</label>
                <textarea value={leaderObservation} onChange={(e) => setLeaderObservation(e.target.value)} placeholder="Insira observações de validação, justificativa técnica ou feedback para o colaborador..." rows={3} maxLength={400} className="w-full bg-white border border-slate-200 rounded-lg text-sm p-3 text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"></textarea>
                <div className="flex justify-end text-[10px] text-slate-400 font-mono pt-0.5"><span>{leaderObservation.length} / 400 caracteres</span></div>
              </div>
            </div>
          </div>
        </form>

        {formError && (
          <div className="px-6 pb-2 -mt-2 animate-fade-in">
            <div className="text-[11px] font-bold text-red-600 bg-red-50 p-2.5 rounded-lg border border-red-100 flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" />{formError}</div>
          </div>
        )}

        <div className="bg-white border-t border-slate-200 px-6 py-4 flex items-center justify-between shrink-0">
          <button type="button" onClick={onClose} className="text-sm font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-6 py-2.5 rounded-lg transition-colors cursor-pointer">Cancelar</button>
          <button type="button" onClick={handleSubmit} className="text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 px-6 py-2.5 rounded-lg shadow-sm hover:shadow transition-all cursor-pointer flex items-center gap-2"><Save className="w-4 h-4" /><span>Salvar Alterações</span></button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// SUB-COMPONENT: AdminSettingsModal
// ==========================================
interface AdminSettingsModalProps {
  currentRules: AdminRules | null;
  dados: ServerData[];
  onClose: () => void;
  onSave: (rules: AdminRules) => void;
}

export function AdminSettingsModal({ currentRules, dados, onClose, onSave }: AdminSettingsModalProps) {
  // Ele varre o banco, pega todos os serviços, remove os repetidos e coloca em letras maiúsculas
  const AVAILABLE_SERVICES = Array.from(new Set(dados.map(d => d.servico).filter(Boolean))).map(s => String(s).toUpperCase());

  // Inicia o array de serviços quebrando a string salva no banco, ou usa padrão
  const [servicos, setServicos] = useState<string[]>(
    currentRules?.servicos_obrigatorios 
      ? currentRules.servicos_obrigatorios.split(',').map(s => s.trim()) 
      : ["INTERNET", "FWA"]
  );
  
  const [status, setStatus] = useState(currentRules?.status_venda_obrigatorio || "CRIADO");
  const [agilidade, setAgilidade] = useState(currentRules?.agilidade_obrigatoria || "Todos");
  
  // Controle para abrir/fechar a lista suspensa de serviços
  const [isServicosOpen, setIsServicosOpen] = useState(false);

  const toggleServico = (servico: string) => {
    setServicos(prev => 
      prev.includes(servico) 
        ? prev.filter(s => s !== servico) 
        : [...prev, servico]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (servicos.length === 0) {
      alert("Por favor, selecione pelo menos um serviço obrigatório.");
      return;
    }
    // Junta o array devolta para texto "INTERNET,FWA" antes de salvar
    onSave({ 
      servicos_obrigatorios: servicos.join(','), 
      status_venda_obrigatorio: status, 
      agilidade_obrigatoria: agilidade 
    });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[450px] overflow-hidden flex flex-col">
        <div className="px-6 pt-5 pb-4 flex items-start justify-between border-b border-slate-100">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-600 uppercase tracking-widest mb-1">
              <Settings className="w-3.5 h-3.5" /><span>Painel do Administrador</span>
            </div>
            <h3 className="font-display font-bold text-slate-900 text-[17px]">Regras de Auditoria Global</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-1.5 rounded-lg transition-colors cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          
          {/* Campo Serviços: Dropdown Múltipla Escolha */}
          <div className="space-y-1.5 relative">
            <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-widest">Serviços Obrigatórios</label>
            
            <button
              type="button"
              onClick={() => setIsServicosOpen(!isServicosOpen)}
              className="w-full bg-white border border-slate-200 rounded-lg text-sm px-3.5 py-2.5 text-slate-700 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 flex justify-between items-center font-medium transition-all"
            >
              <span className="truncate">
                {servicos.length === 0 ? "Nenhum serviço selecionado" : servicos.join(', ')}
              </span>
              <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${isServicosOpen ? 'rotate-180' : ''}`} />
            </button>

            {isServicosOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setIsServicosOpen(false)}></div>
                <div className="absolute top-[65px] left-0 z-20 w-full bg-white border border-slate-200 rounded-lg shadow-xl max-h-48 overflow-y-auto py-1 custom-scrollbar">
                  {AVAILABLE_SERVICES.map(serv => (
                    <button
                      key={serv}
                      type="button"
                      onClick={() => toggleServico(serv)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 flex items-center gap-2.5 transition-colors"
                    >
                      <div className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${servicos.includes(serv) ? 'bg-indigo-600 border-indigo-600' : 'bg-white border-slate-300'}`}>
                        {servicos.includes(serv) && <Check className="w-3 h-3 text-white" />}
                      </div>
                      <span className="text-slate-700 font-medium">{serv}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-widest">Status da Venda Cobrado</label>
            <div className="relative">
              <select value={status} onChange={e => setStatus(e.target.value)} className="w-full bg-white border border-slate-200 rounded-lg text-sm px-3.5 py-2.5 text-slate-700 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 font-medium appearance-none">
                <option value="CRIADO">CRIADO</option>
                <option value="EFETIVADO">EFETIVADO</option>
                <option value="INSTALADO">INSTALADO</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-500">
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-widest">Agilidade do Processo</label>
            <div className="relative">
              <select value={agilidade} onChange={e => setAgilidade(e.target.value)} className="w-full bg-white border border-slate-200 rounded-lg text-sm px-3.5 py-2.5 text-slate-700 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 font-medium appearance-none">
                <option value="Todos">Todos (Sem filtro de agilidade)</option>
                <option value="Efetivado">Criado e Efetivado no mesmo dia</option>
                <option value="Instalado">Efetivado e Instalado no mesmo dia</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-500">
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </div>
            </div>
          </div>
        </form>

        <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex items-center justify-between">
          <button onClick={onClose} type="button" className="text-sm font-bold text-slate-700 hover:text-slate-900 bg-slate-200/50 hover:bg-slate-200 px-6 py-2.5 rounded-lg transition-colors cursor-pointer">Cancelar</button>
          <button onClick={handleSubmit} type="button" className="text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-6 py-2.5 rounded-lg shadow-sm hover:shadow transition-all cursor-pointer flex items-center gap-2"><Save className="w-4 h-4" /><span>Salvar Regra Global</span></button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// MAIN COMPONENT: TelaJustificativaHC
// ==========================================

export default function TelaJustificativaHC({ dados, filters, setFilters }: TelaJustificativaHCProps) {
  const [justificationsList, setJustificationsList] = useState<any[]>([]);
  const [adminRules, setAdminRules] = useState<AdminRules | null>(null);
  
  const [loading, setLoading] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<ZeroedEmployee | null>(null);
  const [selectedDay, setSelectedDay] = useState<ZeroedDay | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'Todos' | 'Justificado' | 'Pendente' | 'GestorPendente' | 'GestorAprovado' | 'GestorRejeitado'>('Todos');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchJustificationsAndRules = async () => {
    setLoading(true);
    try {
      const [justRes, rulesRes] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_URL || ''}/api/justificativas`),
        fetch(`${import.meta.env.VITE_API_URL || ''}/api/regras-justificativa`)
      ]);
      
      if (justRes.ok) setJustificationsList(await justRes.json() || []);
      if (rulesRes.ok) {
        const rulesData = await rulesRes.json();
        // Se a rota existir e retornar dados, salva o adminRules
        if (rulesData && Object.keys(rulesData).length > 0) setAdminRules(rulesData);
      }
    } catch (e) {
      console.error("Erro ao carregar dados do backend:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJustificationsAndRules();
  }, []);

  const handleSaveAdminRules = async (newRules: AdminRules) => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/regras-justificativa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRules)
      });
      if (res.ok) {
        setAdminRules(newRules);
        showToast("Regras do Administrador atualizadas com sucesso!");
      }
    } catch (e) {
      showToast("Erro ao conectar com a API para salvar regras.");
    } finally {
      setShowAdminModal(false);
    }
  };

  const baseFilteredEmployees = useMemo(() => {
    const dateRange = getDateRangeList(filters.dataInicial, filters.dataFinal);
    const workingDates = dateRange.filter(d => {
      const dayOfWeek = new Date(d + 'T00:00:00').getDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) return false;
      const isHolidayDay = isHoliday(d);
      if (filters.feriado === 'Não') return !isHolidayDay;
      if (filters.feriado === 'Sim') return isHolidayDay;
      return true; 
    });

    const sellersMap = new Map<number, ServerData>();
    const activeDaysSet = new Set<string>();

    for (const row of dados) {
      if (!row.matricula) continue;
      if (row.situacao === 'ATIVO' && row.data) activeDaysSet.add(`${row.matricula}_${row.data}`);

      // Filtros hierárquicos e gerais continuam respeitando a tela
      if (filters.gerente.length > 0 && !filters.gerente.includes(row.gerente)) continue;
      if (filters.coordenacao.length > 0 && !filters.coordenacao.includes(row.coordenacao)) continue;
      if (filters.supervisao.length > 0 && (!row.supervisao || !filters.supervisao.includes(row.supervisao))) continue;
      if (filters.lider.length > 0 && (!row.lider || !filters.lider.includes(row.lider))) continue;
      if (filters.consultor.length > 0 && !filters.consultor.includes(row.consultor)) continue;
      if (filters.canal.length > 0 && !filters.canal.includes(row.canal)) continue;
      if (filters.nicho.length > 0 && !filters.nicho.includes(row.nicho)) continue;
      
      const statusExp = (row.status_experiencia || '').trim().toUpperCase();
      if (filters.status_experiencia === 'Experiência' && statusExp !== 'EXPERIENCIA') continue;
      if (filters.status_experiencia === 'Efetivo' && statusExp !== 'EFETIVO') continue;

      if (!sellersMap.has(row.matricula)) sellersMap.set(row.matricula, row);
    }

    const filteredSellersList = Array.from(sellersMap.values());
    const salesMap = new Map<string, number>(); 
    
    // 🔥 TRAVA DO ADMINISTRADOR APLICADA AQUI 🔥
    const enforcedServices = adminRules?.servicos_obrigatorios ? adminRules.servicos_obrigatorios.split(',').map(s=>s.trim().toUpperCase()) : filters.servico;
    const enforcedStatus = adminRules?.status_venda_obrigatorio || filters.status_venda;
    const enforcedAgility = adminRules?.agilidade_obrigatoria || filters.agilidade;

    for (const row of dados) {
      if (!row.matricula) continue;
      
      // Valida o Serviço OBRIGATÓRIO (ignora o que o usuário marcou)
      if (enforcedServices.length > 0 && !enforcedServices.includes((row.servico || '').toUpperCase())) continue;
      
      // Valida o Status OBRIGATÓRIO
      const isStatusActiveForService = row.servico === 'INTERNET' || row.servico === 'FWA';
      if (isStatusActiveForService) {
        if (row.status_venda !== enforcedStatus) continue;
      }

      // Valida a Agilidade OBRIGATÓRIA
      if (enforcedAgility === 'Efetivado' && row.efetivado_mesmo_dia !== 'SIM') continue;
      if (enforcedAgility === 'Instalado' && row.instalado_mesmo_dia !== 'SIM') continue;

      const key = `${row.matricula}_${row.data}`;
      salesMap.set(key, (salesMap.get(key) || 0) + (row.total_vendas || 0));
    }

    const rawZeroedList = filteredSellersList.map(seller => {
      const zeroedDays: ZeroedDay[] = [];
      for (const d of workingDates) {
        if (!activeDaysSet.has(`${seller.matricula}_${d}`)) continue;
        if ((salesMap.get(`${seller.matricula}_${d}`) || 0) === 0) {
          
          const dayRows = dados.filter(r => r.matricula === seller.matricula && r.data === d);
          let dayServices = Array.from(new Set(dayRows.map(r => r.servico).filter(Boolean)));
          
          if (enforcedServices.length > 0) {
            dayServices = dayServices.filter(s => enforcedServices.includes(s.toUpperCase()));
          }
          
          zeroedDays.push({ dateStr: d, services: dayServices.length > 0 ? dayServices : ["INTERNET", "FWA"] });
        }
      }

      if (zeroedDays.length === 0) return null;
      zeroedDays.sort((a, b) => a.dateStr.localeCompare(b.dateStr));

      const updatedDays = zeroedDays.map(day => {
        const found = justificationsList.find(j => {
          if (Number(j.matricula) !== Number(seller.matricula)) return false;
          let jDate = j.data_ocorrencia;
          if (jDate && jDate.includes('T')) jDate = jDate.split('T')[0];
          return jDate === day.dateStr;
        });

        if (found) {
          return {
            ...day,
            justification: {
              reason: found.motivo || "",
              category: found.categoria || "Outros motivos",
              fileName: found.comprovante_nome || undefined,
              fileSize: found.comprovante_tamanho || undefined,
              timestamp: found.atualizado_em ? new Date(found.atualizado_em).toLocaleString('pt-BR') : new Date().toLocaleString('pt-BR'),
              status: found.status || 'Em Análise',
              leaderObservation: found.observacao_lider || ''
            }
          };
        }
        return day;
      });

      return {
        matricula: seller.matricula,
        name: seller.consultor,
        cargo: seller.cargo || "Promotor de Vendas",
        cidade: seller.cidade || seller.cidade_vendedor || "Não cadastrada",
        coordenacao: seller.coordenacao || "Geral",
        days: updatedDays
      };
    }).filter((emp): emp is ZeroedEmployee => emp !== null);

    return rawZeroedList.sort((a, b) => a.name.localeCompare(b.name));
  }, [dados, filters, justificationsList, adminRules]);

  const stats = useMemo(() => {
    let totalZeroedDays = 0, justifiedDaysCount = 0, gestorPendingCount = 0, gestorApprovedCount = 0, gestorRejectedCount = 0;
    baseFilteredEmployees.forEach(emp => {
      emp.days.forEach(day => {
        totalZeroedDays++;
        if (day.justification) {
          justifiedDaysCount++;
          const st = day.justification.status || 'Em Análise';
          if (st === 'Em Análise') gestorPendingCount++;
          else if (st === 'Aprovado') gestorApprovedCount++;
          else if (st === 'Rejeitado') gestorRejectedCount++;
        }
      });
    });
    return {
      totalEmployees: baseFilteredEmployees.length,
      totalZeroedDays,
      justifiedDaysCount,
      pendingDaysCount: totalZeroedDays - justifiedDaysCount,
      gestorPendingCount,
      gestorApprovedCount,
      gestorRejectedCount,
      completionRate: totalZeroedDays > 0 ? Math.round((justifiedDaysCount / totalZeroedDays) * 100) : 0
    };
  }, [baseFilteredEmployees]);

  const filteredEmployees = useMemo(() => {
    return baseFilteredEmployees.map(emp => {
      const d = emp.days.filter(d => {
        if (statusFilter === 'Justificado') return !!d.justification;
        if (statusFilter === 'Pendente') return !d.justification;
        if (statusFilter === 'GestorPendente') return !!d.justification && (d.justification.status === 'Em Análise' || !d.justification.status);
        if (statusFilter === 'GestorAprovado') return !!d.justification && d.justification.status === 'Aprovado';
        if (statusFilter === 'GestorRejeitado') return !!d.justification && d.justification.status === 'Rejeitado';
        return true;
      });
      return { ...emp, days: d };
    }).filter(emp => emp.days.length > 0);
  }, [baseFilteredEmployees, statusFilter]);

  const handleJustifyClick = (employee: ZeroedEmployee, day: ZeroedDay) => {
    setSelectedEmployee(employee); setSelectedDay(day); setShowModal(true);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg); setTimeout(() => setToastMessage(null), 4000);
  };

  const handleSaveJustification = async (reason: string, category: string, file: File | null, fileNameMock?: string, status?: 'Em Análise' | 'Aprovado' | 'Rejeitado', leaderObservation?: string) => {
    if (!selectedEmployee || !selectedDay) return;
    try {
      const resPost = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/justificativas`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matricula: selectedEmployee.matricula, data_ocorrencia: selectedDay.dateStr, categoria: category, motivo: reason, comprovante_nome: fileNameMock || (file ? file.name : null), comprovante_tamanho: file ? `${(file.size / (1024 * 1024)).toFixed(2)} MB` : (selectedDay.justification?.fileSize || null) })
      });

      if (!resPost.ok) {
        const e = await resPost.json(); showToast(`Erro ao salvar: ${e.erro || 'Falha sistêmica'}`); return;
      }

      if (status && status !== 'Em Análise' || (leaderObservation && leaderObservation.trim().length > 0)) {
        await fetch(`${import.meta.env.VITE_API_URL || ''}/api/justificativas/avaliar`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ matricula: selectedEmployee.matricula, data_ocorrencia: selectedDay.dateStr, status: status || 'Em Análise', observacao_lider: leaderObservation || '' })
        });
      }
      showToast(`Justificativa salva para ${selectedEmployee.name}!`);
      fetchJustificationsAndRules();
    } catch (err) {
      showToast('Erro de rede: Não foi possível conectar ao servidor.');
    } finally {
      setShowModal(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in" id="tela-justificativas-root">
      <AnimatePresence>
        {toastMessage && (
          <motion.div initial={{ opacity: 0, y: -40, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -40, scale: 0.95 }} className="fixed top-4 left-4 right-4 md:top-20 md:left-auto md:right-6 z-[99] bg-slate-900 border border-slate-800 text-white text-xs font-semibold px-4.5 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 md:max-w-md">
            <div className="bg-teal-500 text-slate-950 p-1 rounded-full"><Check className="w-3.5 h-3.5 stroke-[3]" /></div>
            <p className="flex-1 leading-tight">{toastMessage}</p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="bg-white border border-slate-200 rounded-xl py-2 px-3.5 shadow-3xs flex flex-col md:flex-row md:items-center justify-between gap-3 -mt-3.5 md:-mt-4 relative overflow-hidden">
        
        <div className="flex flex-wrap items-center justify-center md:justify-start bg-slate-100 p-1 rounded-lg border border-slate-200 shrink-0 gap-1 w-full md:w-auto relative z-10">
          <button type="button" onClick={() => setStatusFilter('Todos')} className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all flex items-center gap-1 ${statusFilter === 'Todos' ? 'bg-slate-700 text-white shadow-3xs' : 'text-slate-500 hover:text-slate-850'}`}><span>Todos</span></button>
          <button type="button" onClick={() => setStatusFilter('Pendente')} className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all flex items-center ${statusFilter === 'Pendente' ? 'bg-rose-600 text-white shadow-3xs' : 'text-slate-500 hover:text-slate-850'}`}><span>Pendente Colab.</span></button>
          <button type="button" onClick={() => setStatusFilter('GestorPendente')} className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all flex items-center ${statusFilter === 'GestorPendente' ? 'bg-amber-600 text-white shadow-3xs' : 'text-slate-500 hover:text-slate-850'}`}><span>Pendente Gestor</span></button>
          <button type="button" onClick={() => setStatusFilter('GestorAprovado')} className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all flex items-center ${statusFilter === 'GestorAprovado' ? 'bg-emerald-600 text-white shadow-3xs' : 'text-slate-500 hover:text-slate-850'}`}><span>Aprovados</span></button>
          <button type="button" onClick={() => setStatusFilter('GestorRejeitado')} className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all flex items-center ${statusFilter === 'GestorRejeitado' ? 'bg-rose-600 text-white shadow-3xs' : 'text-slate-500 hover:text-slate-850'}`}><span>Rejeitados</span></button>
        </div>
        
        <div className="flex items-center gap-2">
          <button onClick={() => setShowAdminModal(true)} className="flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-3 py-1.5 rounded-lg transition-colors border border-indigo-100 shadow-3xs text-[11px] font-bold" title="Configurar Regras do Sistema">
            <Settings className="w-3.5 h-3.5" />
            <span>Regras Globais</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2.5 md:gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-3xs flex items-center gap-2.5"><div className="bg-teal-50 text-teal-600 p-2 rounded-xl border border-teal-100 shrink-0"><User className="w-4 h-4" /></div><div className="min-w-0"><span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide block truncate">HCs com Ocorrência</span><span className="text-base font-extrabold text-slate-800 font-mono leading-none block mt-0.5">{stats.totalEmployees}</span></div></div>
        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-3xs flex items-center gap-2.5"><div className="bg-slate-50 text-slate-600 p-2 rounded-xl border border-slate-200 shrink-0"><Calendar className="w-4 h-4" /></div><div className="min-w-0"><span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide block truncate">Total Dias Zerado</span><span className="text-base font-extrabold text-slate-800 font-mono leading-none block mt-0.5">{stats.totalZeroedDays}</span></div></div>
        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-3xs flex items-center gap-2.5"><div className="bg-rose-50 text-rose-600 p-2 rounded-xl border border-rose-100 shrink-0"><AlertCircle className="w-4 h-4" /></div><div className="min-w-0"><span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide block truncate">Pendente Colab.</span><span className="text-base font-extrabold text-rose-600 font-mono leading-none block mt-0.5">{stats.pendingDaysCount}</span></div></div>
        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-3xs flex items-center gap-2.5"><div className="bg-amber-50 text-amber-600 p-2 rounded-xl border border-amber-100 shrink-0"><Info className="w-4 h-4" /></div><div className="min-w-0"><span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide block truncate">Pendente Gestor</span><span className="text-base font-extrabold text-amber-600 font-mono leading-none block mt-0.5">{stats.gestorPendingCount}</span></div></div>
        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-3xs flex items-center gap-2.5"><div className="bg-emerald-50 text-emerald-600 p-2 rounded-xl border border-emerald-100 shrink-0"><CheckCircle2 className="w-4 h-4" /></div><div className="min-w-0"><span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide block truncate">Aprovados</span><span className="text-base font-extrabold text-emerald-600 font-mono leading-none block mt-0.5">{stats.gestorApprovedCount}</span></div></div>
        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-3xs flex items-center gap-2.5"><div className="bg-red-50 text-red-600 p-2 rounded-xl border border-red-100 shrink-0"><X className="w-4 h-4" /></div><div className="min-w-0"><span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide block truncate">Rejeitados</span><span className="text-base font-extrabold text-red-600 font-mono leading-none block mt-0.5">{stats.gestorRejectedCount}</span></div></div>
        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-3xs flex items-center gap-2.5"><div className={`p-2 rounded-xl border shrink-0 transition-colors ${stats.completionRate === 100 ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-indigo-50 text-indigo-600 border-indigo-100'}`}><ClipboardCheck className="w-4 h-4" /></div><div className="min-w-0 flex-1"><span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide block truncate">Aproveitamento</span><span className="text-base font-extrabold text-slate-800 font-mono leading-none block mt-0.5">{stats.completionRate}%</span></div></div>
      </div>

      <div className="space-y-3" id="justificativas-employees-list">
        {loading ? (
           <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-400">Verificando regras e dados...</div>
        ) : filteredEmployees.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center flex flex-col items-center justify-center gap-2">
            <Check className="w-8 h-8 text-emerald-500 bg-emerald-50 border border-emerald-200 p-1.5 rounded-full" />
            <p className="text-sm font-bold text-slate-700">Tudo em ordem! Nenhuma pendência para a regra atual.</p>
            <p className="text-xs text-slate-400">Nenhum colaborador zerou vendas no período de acordo com as regras do sistema.</p>
          </div>
        ) : (
          filteredEmployees.map((emp) => (
            <EmployeeRow key={emp.matricula} employee={emp} onJustifyClick={handleJustifyClick} />
          ))
        )}
      </div>

      <AnimatePresence>
        {showModal && (
          <JustificationModal employee={selectedEmployee} day={selectedDay} onClose={() => setShowModal(false)} onSave={handleSaveJustification} />
        )}
        {showAdminModal && (
          <AdminSettingsModal currentRules={adminRules} dados={dados} onClose={() => setShowAdminModal(false)} onSave={handleSaveAdminRules} />
        )}
      </AnimatePresence>

    </div>
  );
}

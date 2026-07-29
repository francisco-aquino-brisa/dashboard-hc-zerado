import React, { useState, useRef, useEffect } from 'react';
import { FilterState, ServerData } from '../types';
import { isStatusLockIgnored, getFilteredData, CrossFilterState } from '../utils/filterEngine';
import { Search, ChevronDown, Check, Filter, RefreshCw, Info } from 'lucide-react';

interface FilterPanelProps {
  dados: ServerData[];
  filters: FilterState ;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  isScreen2: boolean;
  onClearAll: () => void;
  activeTab: string;
}

interface DropdownFieldProps {
  label: string;
  filterKey: keyof FilterState;
  options: any[];
  placeholder: string;
  filters: FilterState;
  activeDropdown: string | null;
  setActiveDropdown: (val: string | null) => void;
  toggleMultiSelect: (key: keyof FilterState, val: any) => void;
  selectAll: (key: keyof FilterState, options: any[]) => void;
  clearAllKey: (key: keyof FilterState) => void;
}

function DropdownField({
  label,
  filterKey,
  options,
  placeholder,
  filters,
  activeDropdown,
  setActiveDropdown,
  toggleMultiSelect,
  selectAll,
  clearAllKey,
}: DropdownFieldProps) {
  const selectedList = (filters[filterKey] || []) as any[];
  const isOpen = activeDropdown === filterKey;
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const filteredOptions = options.filter(opt =>
    String(opt).toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setActiveDropdown(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, setActiveDropdown]);

  return (
    <div ref={dropdownRef} className="relative flex flex-col justify-between h-[2.5rem]" id={`filter-dropdown-${filterKey}`}>
      <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wide font-sans leading-none">
        {label}
      </label>
      <button
        onClick={() => {
          setActiveDropdown(isOpen ? null : filterKey);
          setSearchQuery('');
        }}
        type="button"
        className={`w-full flex items-center justify-between px-2 py-1 border rounded-md text-[11px] hover:bg-slate-55 transition-colors focus:ring-1 focus:ring-teal-500/20 text-left cursor-pointer h-[1.625rem] mt-0.5 ${
          selectedList.length > 0 && selectedList.length !== options.length
            ? 'bg-amber-100 border-amber-300 text-amber-900 shadow-sm font-semibold'
            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
        }`}
      >
        <span className="truncate pr-1">
          {selectedList.length === 0 || selectedList.length === options.length
            ? 'Todos'
            : `${selectedList.length} sel.`}
        </span>
        <ChevronDown className={`w-3 h-3 text-slate-450 transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-lg shadow-xl z-50 p-2 max-h-64 overflow-y-auto custom-tooltip-shadow animate-in fade-in duration-100 min-w-[190px]">
          {/* Lupa / Search bar */}
          <div className="relative mb-1.5">
            <Search className="absolute left-2 top-1.5 h-3 w-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Pesquisar..."
              className="w-full pl-6 pr-2 py-0.5 text-[10px] border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-teal-500/20 bg-slate-50"
            />
          </div>

          {/* Quick actions Row (Selecionar / Limpar) */}
          <div className="flex items-center justify-between pb-1 mb-1 border-b border-slate-100 px-1 text-[10px]">
            <button
              type="button"
              onClick={() => selectAll(filterKey, options)}
              className="text-teal-600 font-semibold hover:underline cursor-pointer text-[9px]"
            >
              Todos
            </button>
            {selectedList.length > 0 && (
              <button
                type="button"
                onClick={() => clearAllKey(filterKey)}
                className="text-red-550 font-semibold hover:underline cursor-pointer text-[9px]"
              >
                Limpar
              </button>
            )}
          </div>

          {/* Items list */}
          <div className="space-y-0.5">

            {filteredOptions.length === 0 ? (
              <p className="text-[10px] text-slate-400 p-2 text-center">Nenhum item encontrado.</p>
            ) : (
              filteredOptions.map(opt => {
                const isChecked = selectedList.includes(opt);
                return (
                  <button
                    key={String(opt)}
                    type="button"
                    onClick={() => toggleMultiSelect(filterKey, opt)}
                    className={`w-full flex items-center justify-between px-1.5 py-0.5 text-[10px] rounded transition-colors text-left cursor-pointer ${
                      isChecked 
                        ? 'bg-[#2dd4bf]/20 text-slate-900 font-semibold' 
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span className="truncate pr-1">{opt}</span>
                    {isChecked && <Check className="w-2.5 h-2.5 text-teal-600 stroke-[3px] shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function FilterPanel({ dados, filters, setFilters, isScreen2, onClearAll, activeTab }: FilterPanelProps) {
  // Local state for which dropdown is currently open
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(true);


  const [adminRules, setAdminRules] = useState<any>(null);
  useEffect(() => {
    if (activeTab !== 'justificativa_hc') {
      setAdminRules(null);
      return;
    }
    const fetchRule = async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/regras-justificativa`);
        if (res.ok) {
          const data = await res.json();
          if (data && Object.keys(data).length > 0) setAdminRules(data);
        }
      } catch (e) {}
    };
    fetchRule();
  }, [activeTab]);

  // Helper to calculate cascaded options
  const emptyCrossFilters: CrossFilterState = {};
  const getOptions = (key: keyof FilterState, dataField: (d: ServerData) => any) => {
    const currentFiltersExcludingKey = { ...filters, [key]: [] };
    const filteredDados = getFilteredData(dados, currentFiltersExcludingKey, emptyCrossFilters);
    return Array.from(new Set(filteredDados.map(dataField).filter(Boolean)));
  };

  // Filter option arrays
  const optionsMap = {
    gerente: getOptions('gerente', d => d.gerente),
    coordenacao: getOptions('coordenacao', d => d.coordenacao),
    supervisao: getOptions('supervisao', d => d.supervisao),
    lider: getOptions('lider', d => d.lider),
    consultor: getOptions('consultor', d => d.consultor),
    canal: getOptions('canal', d => d.canal),
    nicho: getOptions('nicho', d => d.nicho),
    servico: getOptions('servico', d => d.servico),
    indicador: getOptions('indicador', d => d.indicador),
    tipo_cidade: getOptions('tipo_cidade', d => d.cidade_vendedor || d.cidade),
    status_venda_options: ['CRIADO', 'EFETIVADO', 'INSTALADO']
  };


  // Helper for multiple choose
  const toggleMultiSelect = (key: keyof FilterState, val: any) => {
    setFilters(prev => {
      const current = prev[key] as any[];
      if (current.includes(val)) {
        return { ...prev, [key]: current.filter(item => item !== val) };
      } else {
        return { ...prev, [key]: [...current, val] };
      }
    });
  };

  const selectAll = (key: keyof FilterState, options: any[]) => {
    setFilters(prev => ({ ...prev, [key]: options }));
  };

  const clearAllKey = (key: keyof FilterState) => {
    setFilters(prev => ({ ...prev, [key]: [] }));
  };

  return (
    <div className="bg-slate-50 border border-slate-250 rounded-xl p-3 shadow-xs w-full transition-all">
      {/* Filters Title Header Row */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-teal-650" />
          <h2 className="font-display font-semibold text-xs text-slate-800">Parâmetros de Filtros e Seleção</h2>
          <span className="hidden md:inline text-[9px] text-slate-400 font-medium tracking-tight">Ajuste o período e as hierarquias em tempo real</span>
        </div>
        {!isExpanded && (
          <button
            onClick={() => setIsExpanded(true)}
            type="button"
            className="flex items-center gap-1 text-[10px] text-teal-700 hover:bg-teal-50 px-2.5 py-1 border border-teal-200 rounded transition-colors cursor-pointer font-bold"
          >
            Mostrar Filtros
            <ChevronDown className="w-3 h-3 text-teal-705" />
          </button>
        )}
      </div>

      {isExpanded && (
        <div className="flex flex-col gap-2.5 pt-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2">
            
            {/* 1. Date range scope */}
            <div className="flex flex-col justify-between h-[2.5rem] col-span-2">
              <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide font-sans leading-none">
                Período
              </span>
              <div className="grid grid-cols-2 gap-1.5 items-center mt-0.5 h-[1.625rem]">
                <div className="flex items-center gap-0.5">
                  <span className="text-[8px] text-slate-400 uppercase font-mono">De</span>
                  <input
                    type="date"
                    value={filters.dataInicial}
                    onChange={e => setFilters(p => ({ ...p, dataInicial: e.target.value }))}
                    className="w-full text-[10px] p-0.5 border border-slate-200 bg-white rounded focus:ring-1 focus:ring-teal-500 outline-none font-mono h-[1.625rem]"
                  />
                </div>
                <div className="flex items-center gap-0.5">
                  <span className="text-[8px] text-slate-400 uppercase font-mono">Até</span>
                  <input
                    type="date"
                    value={filters.dataFinal}
                    onChange={e => setFilters(p => ({ ...p, dataFinal: e.target.value }))}
                    className="w-full text-[10px] p-0.5 border border-slate-200 bg-white rounded focus:ring-1 focus:ring-teal-500 outline-none font-mono h-[1.625rem]"
                  />
                </div>
              </div>
            </div>

            {/* 2. Gerência */}
            <DropdownField
              label="Gerência"
              filterKey="gerente"
              options={optionsMap.gerente}
              placeholder="Gerentes"
              filters={filters}
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              toggleMultiSelect={toggleMultiSelect}
              selectAll={selectAll}
              clearAllKey={clearAllKey}
            />

            {/* 3. Coordenação */}
            <DropdownField
              label="Coordenação"
              filterKey="coordenacao"
              options={optionsMap.coordenacao}
              placeholder="Coordenações"
              filters={filters}
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              toggleMultiSelect={toggleMultiSelect}
              selectAll={selectAll}
              clearAllKey={clearAllKey}
            />

            {/* 3.5. Supervisão */}
            <DropdownField
              label="Supervisão"
              filterKey="supervisao"
              options={optionsMap.supervisao}
              placeholder="Supervisões"
              filters={filters}
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              toggleMultiSelect={toggleMultiSelect}
              selectAll={selectAll}
              clearAllKey={clearAllKey}
            />

            {/* 3.6. Líder */}
            <DropdownField
              label="Líder"
              filterKey="lider"
              options={optionsMap.lider}
              placeholder="Líderes"
              filters={filters}
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              toggleMultiSelect={toggleMultiSelect}
              selectAll={selectAll}
              clearAllKey={clearAllKey}
            />

            {/* 4. Categorias de Cidade */}
            <DropdownField
              label="Cidades"
              filterKey="tipo_cidade"
              options={optionsMap.tipo_cidade}
              placeholder="Cidades"
              filters={filters}
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              toggleMultiSelect={toggleMultiSelect}
              selectAll={selectAll}
              clearAllKey={clearAllKey}
            />

            {/* 6. Vendedor */}
            <DropdownField
              label="Consultor"
              filterKey="consultor"
              options={optionsMap.consultor}
              placeholder="Consultores"
              filters={filters}
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              toggleMultiSelect={toggleMultiSelect}
              selectAll={selectAll}
              clearAllKey={clearAllKey}
            />

            {/* 7. Canal */}
            <DropdownField
              label="Canal"
              filterKey="canal"
              options={optionsMap.canal}
              placeholder="Canais"
              filters={filters}
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              toggleMultiSelect={toggleMultiSelect}
              selectAll={selectAll}
              clearAllKey={clearAllKey}
            />

            {/* 8. Nicho */}
            <DropdownField
              label="Nicho"
              filterKey="nicho"
              options={optionsMap.nicho}
              placeholder="Residencial/PME"
              filters={filters}
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              toggleMultiSelect={toggleMultiSelect}
              selectAll={selectAll}
              clearAllKey={clearAllKey}
            />

            {/* 9. Serviço - AGORA ESTÁ LIVRE E VAI APARECER NA TELA */}
            <DropdownField
              label="Serviço"
              filterKey="servico"
              options={optionsMap.servico}
              placeholder="Serviços"
              filters={filters}
              activeDropdown={activeDropdown}
              setActiveDropdown={setActiveDropdown}
              toggleMultiSelect={toggleMultiSelect}
              selectAll={selectAll}
              clearAllKey={clearAllKey}
            />

            {/* 9.5. Indicador - FICA OCULTO NA TELA DE LEITURA */}
            {activeTab !== 'leitura_justificativas' && (
              <DropdownField
                label="Indicador"
                filterKey="indicador"
                options={optionsMap.indicador}
                placeholder="Indicadores"
                filters={filters}
                activeDropdown={activeDropdown}
                setActiveDropdown={setActiveDropdown}
                toggleMultiSelect={toggleMultiSelect}
                selectAll={selectAll}
                clearAllKey={clearAllKey}
              />
            )}

            {/* 10. Experiência (Condicional para Screen 2, senão oculto) */}
            {isScreen2 && (
              <div className="flex flex-col justify-between h-[2.5rem]">
                <span className="text-[9px] font-bold text-amber-900 uppercase tracking-wide flex items-center gap-1 font-sans leading-none">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  Experiência
                </span>
                <div className="grid grid-cols-3 gap-0.5 bg-amber-200/20 p-0.5 rounded mt-0.5 h-[1.625rem] items-center">
                  {(['Todos', 'Experiência', 'Efetivo'] as const).map(option => {
                    const active = filters.status_experiencia === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setFilters(prev => ({ ...prev, status_experiencia: option }))}
                        className={`py-0.5 text-[9px] rounded font-medium transition-all cursor-pointer truncate ${
                          active
                            ? 'bg-amber-600 text-white shadow-xs font-semibold'
                            : 'text-amber-850 hover:bg-amber-100/55'
                        }`}
                      >
                        {option === 'Experiência' ? 'Em Exp.' : option === 'Efetivo' ? 'Efetivo' : 'Todos'}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

         {/* Quebra de linha para os filtros inferiores */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 pt-2 border-t border-slate-100/60 mt-0.5">
            
            {/* ESTA É A LINHA QUE ESCONDE OS 3 FILTROS NA TELA DE LEITURA */}
            {activeTab !== 'leitura_justificativas' && (
              <>
                {/* 11. Status de Venda - SÓ APARECE SE NÃO TIVER REGRA DO ADMIN */}
                {!adminRules?.status_venda_obrigatorio && (
                  <div className={`flex flex-col justify-between h-[2.5rem] min-w-[210px] transition-all duration-200 ${
                    filters.servico.length > 0 && filters.servico.every(s => s === '5G' || s === 'RENOVAÇÃO') ? 'opacity-60' : ''
                  }`}>
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide font-sans leading-none flex items-center gap-1">
                      Status da Venda <span className="text-teal-600 font-bold">*</span>
                      {filters.servico.length > 0 && filters.servico.every(s => s === '5G' || s === 'RENOVAÇÃO') && (
                        <span className="text-[8px] text-amber-700 bg-amber-50 px-1 py-0.2 rounded border border-amber-250 font-sans tracking-normal font-semibold normal-case">
                          Não se aplica para 5G/Renovação
                        </span>
                      )}
                    </span>
                    
                    <div className="flex gap-0.5 p-0.5 rounded mt-0.5 h-[1.625rem] items-center overflow-x-auto custom-scrollbar bg-slate-200/50">
                      {filters.servico.length > 0 && filters.servico.every(s => s === '5G' || s === 'RENOVAÇÃO') ? (
                        <div className="text-[9px] text-slate-500 italic px-2 font-medium">
                          Apenas p/ Internet e FWA
                        </div>
                      ) : (
                        optionsMap.status_venda_options.map(status => {
                          const active = filters.status_venda === status;
                          return (
                            <button
                              key={String(status)}
                              type="button"
                              onClick={() => setFilters(prev => ({ ...prev, status_venda: String(status) }))}
                              className={`px-3 py-0.5 text-[9px] rounded font-medium transition-all truncate min-w-max ${
                                active
                                  ? 'bg-white text-teal-650 shadow-xs font-semibold cursor-pointer'
                                  : 'text-slate-550 hover:text-slate-705 cursor-pointer'
                              }`}
                            >
                              {String(status)}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* 13. Agilidade (Processo) - SÓ APARECE SE NÃO TIVER REGRA DO ADMIN */}
                {!adminRules?.agilidade_obrigatoria && (
                  <div className="flex flex-col justify-between h-[2.5rem] min-w-[290px] w-[290px] relative">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide font-sans leading-none flex items-center gap-1">
                      Agilidade
                      <span className="relative inline-block group/info select-none">
                        <Info className="w-3 h-3 text-slate-400 hover:text-teal-600 transition-colors cursor-help" />
                        <span className="pointer-events-none absolute bottom-full left-0 mb-1.5 w-64 bg-slate-900/95 p-1.5 text-[9px] text-white rounded-md shadow-md opacity-0 group-hover/info:opacity-100 transition-opacity duration-150 z-50 font-normal normal-case leading-relaxed border border-slate-700">
                          <div className="space-y-1">
                            <p><strong>Efetivado m. dia:</strong> Criadas e efetivadas na mesma data.</p>
                            <p><strong>Instalado m. dia:</strong> Efetivadas e instaladas na mesma data.</p>
                          </div>
                        </span>
                      </span>
                    </span>
                    
                    <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded mt-0.5 h-[1.625rem] items-center bg-slate-200/50">
                      {([
                        { value: 'Todos', label: 'Todos' },
                        { value: 'Efetivado', label: 'Criado e Efetivado no mesmo dia' },
                        { value: 'Instalado', label: 'Efetivado e Instalado no mesmo day' }
                      ] as const).map(option => {
                        const active = filters.agilidade === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setFilters(prev => ({ ...prev, agilidade: option.value }))}
                            title={option.label}
                            className={`py-0.5 px-2 text-[9px] rounded font-medium transition-all cursor-pointer truncate ${
                              active
                                ? 'bg-white text-teal-650 shadow-xs font-semibold'
                                : 'text-slate-550 hover:text-slate-705'
                            }`}
                          >
                            {option.value === 'Todos' ? 'Todos' : option.value === 'Efetivado' ? 'Efetivado m. dia' : 'Instalado m. dia'}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 14. Tipo de Cidade (FTTH, HIBRIDA, 5G ONLY) */}
                <div className="flex flex-col justify-between h-[2.5rem] min-w-[280px] w-[280px]">
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide font-sans leading-none">
                    Tipo de Cidade
                  </span>
                  <div className="grid grid-cols-4 gap-0.5 bg-slate-200/50 p-0.5 rounded mt-0.5 h-[1.625rem] items-center">
                    {[
                      { value: 'Todos', label: 'Todos' },
                      { value: 'FTTH', label: 'FTTH' },
                      { value: 'HIBRIDA', label: 'HÍBRIDA' },
                      { value: '5G ONLY', label: '5G ONLY' }
                    ].map(option => {
                      const active = filters.perfil_cidade === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setFilters(prev => ({ ...prev, perfil_cidade: option.value as any }))}
                          className={`py-0.5 px-2 text-[9px] rounded font-medium transition-all cursor-pointer truncate ${
                            active
                              ? 'bg-white text-teal-650 shadow-xs font-semibold'
                              : 'text-slate-550 hover:text-slate-705'
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Bottom Actions Row (Ocultar / Restaurar de volta na parte inferior) */}
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2.5 mt-1">
            <button
              onClick={onClearAll}
              title="Resetar filtros"
              className="flex items-center gap-1 text-[10px] font-bold text-slate-500 hover:text-slate-800 py-1 px-2.5 border border-slate-200 rounded-md bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-2.5 h-2.5" />
              Restaura Predefinições
            </button>
            <button
              onClick={() => {
                setIsExpanded(false);
                setActiveDropdown(null);
              }}
              type="button"
              className="flex items-center gap-1 text-[10px] text-teal-700 hover:bg-teal-50 px-2.5 py-1 border border-teal-200 rounded-md transition-colors cursor-pointer font-bold"
            >
              Ocultar Filtros
              <ChevronDown className="w-2.5 h-2.5 text-teal-700 rotate-180" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
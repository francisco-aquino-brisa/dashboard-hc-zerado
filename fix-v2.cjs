const fs = require('fs');

const files = [
  'src/components/TelaDesempenho.tsx',
  'src/components/TelaAnalise.tsx'
];

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');

  // Fix props
  content = content.replace(/interface TelaDesempenhoProps {/g, 'interface TelaDesempenhoProps {\n  dados: ServerData[];');
  content = content.replace(/interface TelaAnaliseProps {/g, 'interface TelaAnaliseProps {\n  dados: ServerData[];');

  // Fix destructing props
  content = content.replace(/export default function TelaDesempenho\(\{ filters/g, 'export default function TelaDesempenho({ dados, filters');
  content = content.replace(/export default function TelaAnalise\(\{ filters/g, 'export default function TelaAnalise({ dados, filters');

  // Fix cross filter assignment (matricula isn't in crossFilters yet? Or wait, crossFilters has vendedorId)
  // Cross filter interface uses `vendedorId: number | null`.
  
  // Replace v.id with v.matricula
  content = content.replace(/\.id/g, '.matricula');

  // getFilteredSellers / Production -> getFilteredData
  content = content.replace(/const filteredSellers = useMemo\(\(\) => getFilteredSellers\(.*?\);/g, 'const filteredData = useMemo(() => getFilteredData(dados, filters, crossFilters), [dados, filters, crossFilters]);\n  const filteredSellers = useMemo(() => {\n    const map = new Map<number, ServerData>();\n    filteredData.forEach(d => { if(!map.has(d.matricula)) map.set(d.matricula, d) });\n    return Array.from(map.values());\n  }, [filteredData]);');
  content = content.replace(/const filteredProduction = useMemo\(\(\) => getFilteredProduction.*?\);/g, 'const filteredProduction = filteredData;');

  // Ferias info: change v.feriasInfo to v.situacao === 'Férias'
  content = content.replace(/v\.statusFimDeMes === 'Férias' && v\.feriasInfo/g, "v.situacao === 'Férias'");
  content = content.replace(/if \(dateStr >= v\.feriasInfo\.dataInicio && dateStr <= v\.feriasInfo\.dataFim\) return false;/g, "// (mocked ferias date range check removed as ServerData doesn't have it)");

  // Import duplicates ServerData, ServerData
  content = content.replace(/ServerData, ServerData/g, 'ServerData');

  fs.writeFileSync(file, content);
  console.log(`Fixed ${file}`);
});

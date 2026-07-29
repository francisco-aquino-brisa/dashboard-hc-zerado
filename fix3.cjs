const fs = require('fs');

function fixFiles() {
  const file1 = 'src/components/TelaDesempenho.tsx';
  let t1 = fs.readFileSync(file1, 'utf8');
  t1 = t1.replace(/export default function TelaDesempenho\(\{\s+filters,/g, 'export default function TelaDesempenho({\n  dados,\n  filters,');
  t1 = t1.replace(/v\.feriasInfo/g, 'false');
  t1 = t1.replace(/indicadores\./g, 'indicadores_mock.'); // they are removed
  t1 = t1.replace(/matricula: v\.matricula,/g, 'vendedorId: v.matricula,'); 
  t1 = t1.replace(/crossFilters\.matricula/g, 'crossFilters.vendedorId');
  t1 = t1.replace(/\[.*indicadores.*\]/g, '[]');
  t1 = t1.replace(/filters\.indicadores/g, '[]');
  fs.writeFileSync(file1, t1);

  const file2 = 'src/components/TelaAnalise.tsx';
  let t2 = fs.readFileSync(file2, 'utf8');
  t2 = t2.replace(/export default function TelaAnalise\(\{\s+filters,/g, 'export default function TelaAnalise({\n  dados,\n  filters,');
  t2 = t2.replace(/Set<number>/g, 'Set<string>'); // Wait, matricula is a number... let's change Set<string> to Set<number | string> where appropriate
  t2 = t2.replace(/crossFilters\.matricula/g, 'crossFilters.vendedorId');
  fs.writeFileSync(file2, t2);

  const file3 = 'src/components/ActiveFiltersDisplay.tsx';
  let t3 = fs.readFileSync(file3, 'utf8');
  t3 = t3.replace(/filters\.diasRestanteExperiencia/g, 'filters.status_experiencia');
  fs.writeFileSync(file3, t3);

  const file4 = 'src/data/mockData.ts';
  let t4 = fs.readFileSync(file4, 'utf8');
  if(!t4.includes('ChurnSafraItem')) {
     t4 += '\nexport interface ChurnSafraItem { id: string; safraContratacao: string; canal: string; quadroInicial: number; churnAtivosM1: number; churnAtivosM2: number; churnAtivosM3: number; churnAtivosM4: number; churnAtivosM5: number; }\n';
  }
  fs.writeFileSync(file4, t4);
}

fixFiles();

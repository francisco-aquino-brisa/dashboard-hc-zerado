const fs = require('fs');

const files = [
  'src/components/TelaDesempenho.tsx',
  'src/components/TelaAnalise.tsx'
];

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');

  // Replace Vendedor properties
  content = content.replace(/\.nome/g, '.consultor');
  // Be careful with gerencia as it can be the string 'gerencia' in crossFilters etc...
  content = content.replace(/\.gerencia/g, '.gerente');
  // statusFimDeMes -> situacao
  content = content.replace(/\.statusFimDeMes/g, '.situacao');
  
  // ProducaoItem properties
  content = content.replace(/\.vendedorId/g, '.matricula');
  content = content.replace(/\.quantidade/g, '.total_vendas');
  
  // statusServico -> status_venda
  content = content.replace(/statusServico/g, 'status_venda');

  // Remove getFilteredSellers, getFilteredProduction from imports since we use getFilteredData
  content = content.replace(/getFilteredSellers([\s\S]*?)getFilteredProduction,/g, 'getFilteredData,');
  
  // Also type overrides
  content = content.replace(/Vendedor\[\]/g, 'ServerData[]');
  content = content.replace(/ProducaoItem\[\]/g, 'ServerData[]');
  
  content = content.replace(/Vendedor([^A-Za-z])/g, 'ServerData$1');
  content = content.replace(/ProducaoItem([^A-Za-z])/g, 'ServerData$1');

  fs.writeFileSync(file, content);
  console.log(`Refactored ${file}`);
});

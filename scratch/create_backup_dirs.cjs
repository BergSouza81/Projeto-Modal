const fs = require('fs');
const path = require('path');

const modules = [
  'visao_geral',
  'financeiro',
  'fluxo_caixa',
  'suprimentos',
  'contratos',
  'rh',
  'obras',
  'projeto_5d',
  'qualidade',
  'relatorio'
];

modules.forEach(mod => {
  const dirPath = path.join('public/banco/backup', mod);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    // create a simple placeholder config file
    fs.writeFileSync(path.join(dirPath, 'module.json'), JSON.stringify({ module: mod, status: 'isolated' }, null, 2));
    console.log('Created backup folder for:', mod);
  }
});

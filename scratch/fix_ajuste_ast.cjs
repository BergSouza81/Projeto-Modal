const fs = require('fs');
let lines = fs.readFileSync('src/components/FinancialDashboard.tsx', 'utf8').split('\n');

for(let i=0; i<lines.length; i++) {
  if (lines[i].includes('AJUSTE.SIENGE.01')) {
     // Find the `if` block before it
     let ifStart = i;
     while(ifStart >= 0 && !lines[ifStart].includes('if (Math.abs(diffGross)')) {
         ifStart--;
     }
     
     if (ifStart >= 0) {
         // Comment out the condition
         lines[ifStart] = lines[ifStart].replace('if', '// if');
         // We also need to find the closing brace. The easiest way is to just delete the block lines.
         let end = ifStart + 1;
         let openBraces = 1;
         while(end < lines.length && openBraces > 0) {
             if (lines[end].includes('{')) openBraces++;
             if (lines[end].includes('}')) openBraces--;
             lines[end] = '// ' + lines[end];
             end++;
         }
     }
  }
}
fs.writeFileSync('src/components/FinancialDashboard.tsx', lines.join('\n'));
console.log('Fixed AJUSTE logic.');

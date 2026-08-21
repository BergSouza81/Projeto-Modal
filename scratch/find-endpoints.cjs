const fs = require('fs');

const SUBDOMAIN = 'dinamicaempreendimentos';
const ACCESS_NAME = 'dinamicaempreendimentos-jrmorais';
const TOKEN = 'rRx0W3r1opSPoM1G4ce6UkRWiiK0U0Qr';

const headers = {
  'Authorization': `Basic ${Buffer.from(`${ACCESS_NAME}:${TOKEN}`).toString('base64')}`,
  'Accept': 'application/json'
};

const endpointsToTry = [
  '/api/v1/invoices',
  '/api/v1/commercial/invoices',
  '/api/v1/notas-fiscais',
  '/api/v1/sales/invoices',
  '/api/v1/faturamento',
  '/api/v1/fiscal/invoices',
  '/api/v1/commercial/notas-fiscais'
];

async function testEndpoints() {
  for (const endpoint of endpointsToTry) {
    const url = `https://api.sienge.com.br/${SUBDOMAIN}/public${endpoint}`;
    console.log(`\nTesting: ${url}`);
    
    try {
      const response = await fetch(url, { headers });
      const status = response.status;
      console.log(`Status: ${status}`);
      
      if (status === 200) {
        const data = await response.json();
        console.log(`SUCCESS! Received ${data.results ? data.results.length : (Array.isArray(data) ? data.length : 'unknown')} items.`);
        console.log('Sample:', JSON.stringify(data.results ? data.results[0] : (Array.isArray(data) ? data[0] : data), null, 2).slice(0, 300));
      } else if (status === 404) {
        console.log('Not Found');
      } else {
        const text = await response.text();
        console.log('Error:', text.slice(0, 100));
      }
    } catch (e) {
      console.log('Exception:', e.message);
    }
  }
}

testEndpoints();

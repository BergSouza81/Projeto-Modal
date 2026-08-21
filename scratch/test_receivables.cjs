const fs = require('fs');
const SUBDOMAIN = 'dinamicaempreendimentos';
const ACCESS_NAME = 'dinamicaempreendimentos-jrmorais';
const TOKEN = 'rRx0W3r1opSPoM1G4ce6UkRWiiK0U0Qr';

const headers = {
  'Authorization': `Basic ${Buffer.from(`${ACCESS_NAME}:${TOKEN}`).toString('base64')}`,
  'Accept': 'application/json'
};

async function test() {
  const url = `https://api.sienge.com.br/${SUBDOMAIN}/public/api/v1/receivables?startDate=2026-07-01&endDate=2026-07-31&limit=100`;
  const response = await fetch(url, { headers });
  console.log('receivables status:', response.status);
  if (response.status === 200) {
    const data = await response.json();
    console.log('receivables count:', data.results ? data.results.length : 0);
  }
}
test();

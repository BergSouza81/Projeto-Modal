const fs = require('fs');
const SUBDOMAIN = 'dinamicaempreendimentos';
const ACCESS_NAME = 'dinamicaempreendimentos-jrmorais';
const TOKEN = 'rRx0W3r1opSPoM1G4ce6UkRWiiK0U0Qr';

const headers = {
  'Authorization': `Basic ${Buffer.from(`${ACCESS_NAME}:${TOKEN}`).toString('base64')}`,
  'Accept': 'application/json'
};

async function test() {
  const url = `https://api.sienge.com.br/${SUBDOMAIN}/public/api/v1/subsystems/financeiro/contas-a-receber/parcelas?limit=1`;
  const response = await fetch(url, { headers });
  console.log(response.status);
  const data = await response.json();
  console.log(data);
}
test();

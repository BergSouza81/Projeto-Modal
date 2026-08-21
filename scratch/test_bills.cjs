const fs = require('fs');

const SUBDOMAIN = 'dinamicaempreendimentos';
const ACCESS_NAME = 'dinamicaempreendimentos-jrmorais';
const TOKEN = 'rRx0W3r1opSPoM1G4ce6UkRWiiK0U0Qr';

const headers = {
  'Authorization': `Basic ${Buffer.from(`${ACCESS_NAME}:${TOKEN}`).toString('base64')}`,
  'Accept': 'application/json'
};

async function test() {
  const url = `https://api.sienge.com.br/${SUBDOMAIN}/public/api/v1/bills?limit=1`;
  const response = await fetch(url, { headers });
  console.log(response.status);
  if (response.status === 200) {
    const data = await response.json();
    console.log(data);
  } else {
    console.log(await response.text());
  }
}
test();

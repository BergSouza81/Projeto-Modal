import fs from 'fs';
import path from 'path';

function randomDate(start, end) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

function formatDate(date) {
  return date.toISOString().split('T')[0];
}

const numCostCenters = 5;
const numRequests = 200;
const numOrders = 150;
const numQuotations = 80;
const numStockItems = 50;

const costCenters = Array.from({ length: numCostCenters }, (_, i) => ({
  id: i + 1,
  name: `Obra ${String.fromCharCode(65 + i)}`,
}));

const purchaseRequests = [];
const purchaseOrderItems = [];
const purchaseOrders = [];
const deliverySchedules = [];
const receiptMaterials = [];
const purchaseQuotations = [];
const stockInventories = [];
const stockMovements = [];

const julyStart = new Date('2026-07-01T00:00:00Z');
const julyEnd = new Date('2026-07-31T23:59:59Z');

// 1. Purchase Requests
for (let i = 1; i <= numRequests; i++) {
  const creationDate = randomDate(julyStart, julyEnd);
  // Add some cancelled and emergency requests
  const statusRnd = Math.random();
  const status = statusRnd < 0.1 ? 'CANCELADO' : statusRnd < 0.3 ? 'PARCIALMENTE_ATENDIDO' : 'PENDENTE';
  const attendedQuantity = status === 'PENDENTE' ? 0 : status === 'CANCELADO' ? 0 : 5;
  
  const emergency = Math.random() < 0.2;
  const priority = emergency ? 'ALTA' : 'NORMAL';
  const buildingId = costCenters[Math.floor(Math.random() * costCenters.length)].id;
  
  purchaseRequests.push({
    id: i,
    itemId: i * 10,
    creationDate: formatDate(creationDate),
    status,
    attendedQuantity,
    emergency,
    priority,
    buildingId,
    buildingName: costCenters.find(c => c.id === buildingId).name
  });
}

// 2. Purchase Orders & Delivery & Receipts
for (let i = 1; i <= numOrders; i++) {
  // link to a request
  const pr = purchaseRequests[Math.floor(Math.random() * purchaseRequests.length)];
  const issueDate = new Date(new Date(pr.creationDate).getTime() + Math.random() * 5 * 24 * 60 * 60 * 1000); // 0-5 days lead time
  
  purchaseOrders.push({
    id: i,
    issueDate: formatDate(issueDate),
  });
  
  const itemNumber = i * 100;
  purchaseOrderItems.push({
    purchaseOrderId: i,
    itemNumber,
    purchaseRequestItemId: pr.itemId
  });
  
  const deliveryDate = new Date(issueDate.getTime() + Math.random() * 10 * 24 * 60 * 60 * 1000); // 0-10 days delivery
  deliverySchedules.push({
    purchaseOrderId: i,
    itemNumber,
    deliveryDate: formatDate(deliveryDate),
  });
  
  const receiptDate = new Date(deliveryDate.getTime() + (Math.random() - 0.2) * 5 * 24 * 60 * 60 * 1000); // early or late
  receiptMaterials.push({
    purchaseOrderId: i,
    receiptDate: formatDate(receiptDate),
  });
}

// 3. Purchase Quotations
for (let i = 1; i <= numQuotations; i++) {
  const openingDate = randomDate(julyStart, julyEnd);
  const closingDate = new Date(openingDate.getTime() + Math.random() * 14 * 24 * 60 * 60 * 1000); // up to 14 days
  purchaseQuotations.push({
    id: i,
    openingDate: formatDate(openingDate),
    closingDate: formatDate(closingDate),
  });
}

// 4. Stock Inventories & Movements
for (const cc of costCenters) {
  for (let i = 1; i <= numStockItems; i++) {
    const quantity = Math.floor(Math.random() * 1000);
    const unitCost = Math.random() * 100;
    stockInventories.push({
      costCenterId: cc.id,
      resourceId: i,
      referenceDate: '2026-07-31',
      month: 7,
      quantity,
      unitCost
    });
    
    // Some random movements to calculate average consumption
    for (let j = 0; j < 5; j++) {
      const movementDate = randomDate(julyStart, julyEnd);
      stockMovements.push({
        costCenterId: cc.id,
        resourceId: i,
        movementType: 'SAIDA',
        movementDate: formatDate(movementDate),
        quantity: Math.floor(Math.random() * 50)
      });
    }
  }
}

const data = {
  purchaseRequests,
  purchaseOrders,
  purchaseOrderItems,
  deliverySchedules,
  receiptMaterials,
  purchaseQuotations,
  stockInventories,
  stockMovements,
  costCenters
};

const outDir = path.resolve(process.cwd(), 'public', 'banco', 'backup', 'Suprimentos');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.resolve(outDir, 'suprimentos-dados.json'), JSON.stringify(data, null, 2));

console.log('Mock data generated successfully at public/banco/backup/Suprimentos/suprimentos-dados.json');

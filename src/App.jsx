import { useState } from 'react';
import { CompanyBalanceModal } from './components/CompanyBalanceModal';

const initialCompanies = [
  { id: '1', name: 'Empresa A', entradas: 500, saidas: 200, saldoAtual: 300 },
  { id: '2', name: 'Empresa B', entradas: 700, saidas: 300, saldoAtual: 400 },
  { id: '3', name: 'Empresa C', entradas: 1500, saidas: 900, saldoAtual: 600 },
];

function App() {
  const [companies, setCompanies] = useState(initialCompanies);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleOpenModal = (company) => {
    setSelectedCompany(company);
    setIsModalOpen(true);
  };

  const handleSaveBalance = async (payload) => {
    try {
      const response = await fetch(`http://localhost:8000/api/datamine/empresas/${payload.companyId}/saldo`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          valorAlimentado: payload.valorAlimentado,
          saldoFinal: payload.saldoFinal,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const message = data?.detail || data?.message || 'Erro ao atualizar o saldo da empresa.';
        throw new Error(message);
      }

      setCompanies((prev) =>
        prev.map((company) =>
          company.id === payload.companyId
            ? { ...company, saldoAtual: payload.saldoFinal }
            : company,
        ),
      );
    } catch (error) {
      throw error;
    }
  };

  return (
    <div className="app">
      <h1 className="title">Datamine</h1>

      <div className="companies">
        {companies.map((company) => (
          <div key={company.id} className="company-card">
            <div className="company-meta">
              <span className="company-name">{company.name}</span>
              <span className="company-balance">
                Saldo atual: R$ {(company.saldoAtual ?? 0).toFixed(2)}
              </span>
            </div>

            <button
              type="button"
              className="company-action"
              onClick={() => handleOpenModal(company)}
            >
              Informar saldo
            </button>
          </div>
        ))}
      </div>

      {selectedCompany && (
        <CompanyBalanceModal
          isOpen={isModalOpen}
          companyId={selectedCompany.id}
          companyName={selectedCompany.name}
          genesisEntradas={selectedCompany.entradas}
          genesisSaidas={selectedCompany.saidas}
          onClose={() => setIsModalOpen(false)}
          onSave={handleSaveBalance}
        />
      )}
    </div>
  );
}

export default App;

import { useState } from 'react';

export function CompanyBalanceModal({
  isOpen,
  companyId,
  companyName,
  genesisEntradas,
  genesisSaidas,
  onClose,
  onSave,
}) {
  const [valorAlimentado, setValorAlimentado] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const valorNumerico = Number(valorAlimentado) || 0;
  const saldoFinal = valorNumerico + genesisEntradas - genesisSaidas;

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (valorAlimentado === '' || Number(valorAlimentado) < 0) {
      setError('Informe um valor alimentado válido.');
      return;
    }

    try {
      setError('');
      setIsSaving(true);

      await Promise.resolve(
        onSave({
          companyId,
          companyName,
          valorAlimentado: valorNumerico,
          saldoFinal,
        }),
      );

      onClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Não foi possível salvar o saldo.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-panel">
        <h3>Saldo de Hoje - {companyName}</h3>

        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <label className="label">Valor Alimentado (Input)</label>
            <input
              type="number"
              step="0.01"
              value={valorAlimentado}
              onChange={(event) => setValorAlimentado(event.target.value)}
              placeholder="0,00"
              autoFocus
              disabled={isSaving}
              className={`input ${error ? 'error' : ''}`}
            />
            {error && <div className="error-text">{error}</div>}
          </div>

          <div className="summary-box">
            <div><strong>(+) Entrada Genesis:</strong> R$ {genesisEntradas.toFixed(2)}</div>
            <div><strong>(-) Saída Genesis:</strong> R$ {genesisSaidas.toFixed(2)}</div>
            <hr />
            <div><strong>(=) Saldo Final:</strong> R$ {saldoFinal.toFixed(2)}</div>
          </div>

          <div className="modal-actions">
            <button type="button" className="secondary-btn" onClick={onClose} disabled={isSaving}>
              Cancelar
            </button>
            <button type="submit" className="primary-btn" disabled={isSaving}>
              {isSaving ? 'Salvando...' : 'Adicionar ao Datamine'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

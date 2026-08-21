import { useEffect, useState } from 'react';
import { Project5DDetails } from '../../../types';
import { ContractsInsights, buildContractsInsights, getProjectExecutedValue, getProjectMargin, getProjectProgress, getProjectRiskScore } from '../kpis/contractsModel';
import ContractsSections from '../../../components/contracts/ContractsSections';

interface ContractsDashboardProps {
  data: {
    availableProjects: Project5DDetails[];
    projectDetails: Project5DDetails;
    contractsInsights?: ContractsInsights;
    [key: string]: unknown;
  };
}

export default function ContractsDashboard({ data }: ContractsDashboardProps) {
  const [selectedProjectId, setSelectedProjectId] = useState(data.projectDetails.id);
  const contractsInsights = data.contractsInsights ?? buildContractsInsights(
    data.availableProjects,
    [],
    data.availableProjects.map(project => ({ mes: project.contrato, total: project.valorContratado / 1000000 })),
    data.projectDetails,
  );

  useEffect(() => {
    setSelectedProjectId(data.projectDetails.id);
  }, [data.projectDetails.id]);

  return (
    <div data-testid="contracts-dashboard" className="p-6 text-slate-200 animate-fade-in select-text">
      <ContractsSections
        projectDetails={data.projectDetails}
        availableProjects={data.availableProjects}
        contractsInsights={contractsInsights}
        selectedProjectId={selectedProjectId}
        onSelectProjectId={setSelectedProjectId}
      />
    </div>
  );
}

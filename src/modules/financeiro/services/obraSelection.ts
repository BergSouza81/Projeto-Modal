import { FilterState, Project5DDetails } from '../../../types';

export function resolveObraSelection(
  previous: FilterState,
  obra: string,
  availableProjects: Project5DDetails[],
): FilterState {
  if (obra === 'Todas') {
    return {
      ...previous,
      obra,
      cliente: 'Todos',
      responsavel: 'Todos',
    };
  }

  const selectedProject = availableProjects.find(project => project.name === obra);

  return {
    ...previous,
    obra,
    cliente: selectedProject?.cliente ?? 'Todos',
    responsavel: selectedProject?.gerenteObra ?? 'Todos',
  };
}
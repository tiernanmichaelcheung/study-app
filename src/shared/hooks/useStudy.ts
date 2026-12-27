import { useLiveQuery } from 'dexie-react-hooks';
import { study } from '@/platform/cards/service';
export function useDatasets() {
  return useLiveQuery(() => study.getDatasets(), []);
}
export function useCards(id: string) {
  return useLiveQuery(() => study.getCards(id), [id]);
}
export function useDataset(id: string) {
  return useLiveQuery(() => study.getDataset(id), [id]);
}

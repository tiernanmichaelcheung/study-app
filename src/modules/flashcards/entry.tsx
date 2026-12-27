import { useParams } from 'react-router-dom';
import { DatasetPicker } from '@/shared/components/DatasetPicker';
import { Flashcards } from './components/Flashcards';
export default function Entry() {
  const { datasetId } = useParams();
  return datasetId ? (
    <Flashcards key={datasetId} id={datasetId} />
  ) : (
    <DatasetPicker moduleId="flashcards" title="Flashcards" />
  );
}

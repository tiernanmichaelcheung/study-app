import { useParams } from 'react-router-dom';
import { DatasetPicker } from '@/shared/components/DatasetPicker';
import { Tests } from './components/Tests';
export default function Entry() {
  const { datasetId } = useParams();
  return datasetId ? (
    <Tests key={datasetId} id={datasetId} />
  ) : (
    <DatasetPicker moduleId="tests" title="Tests" />
  );
}

import { Component, lazy, Suspense, type ReactNode } from 'react';
import { Link, Route, Routes, useParams } from 'react-router-dom';
import { modules } from './moduleRegistry';
import { ModuleTheme } from '@/platform/theme/Theme';
import Home from '@/pages/Home';
import Library from '@/pages/Library';
import Settings from '@/pages/Settings';
import SetDetail from '@/pages/SetDetail';
import SetEditor from '@/pages/SetEditor';
import { Notice } from '@/shared/components/Common';
const components = new Map(modules.map((m) => [m.id, lazy(m.load)]));
class ModuleBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="panel stack">
        <Notice error>This module could not open. Other modules are still available.</Notice>
        <Link className="button" to="/">
          Return home
        </Link>
      </div>
    ) : (
      this.props.children
    );
  }
}
function ModuleRoute() {
  const { moduleId = '', datasetId } = useParams();
  const module = modules.find((m) => m.id === moduleId);
  const Screen = components.get(moduleId);
  if (!module || !Screen) return <Notice error>Module not found.</Notice>;
  return (
    <ModuleBoundary key={moduleId + ':' + (datasetId || '')}>
      <ModuleTheme module={module}>
        <Suspense fallback={<p>Loading module…</p>}>
          <Screen />
        </Suspense>
      </ModuleTheme>
    </ModuleBoundary>
  );
}
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/library" element={<Library />} />
      <Route path="/library/new" element={<SetEditor key="new" />} />
      <Route path="/library/:id" element={<SetDetail />} />
      <Route path="/library/:id/edit" element={<SetEditor />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/module/:moduleId" element={<ModuleRoute />} />
      <Route path="/module/:moduleId/:datasetId" element={<ModuleRoute />} />
      <Route
        path="*"
        element={
          <>
            <Notice error>Page not found.</Notice>
            <Link to="/">Home</Link>
          </>
        }
      />
    </Routes>
  );
}

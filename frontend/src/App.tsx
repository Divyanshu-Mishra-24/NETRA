import { useEffect, useState } from 'react';
import Dashboard from './pages/Dashboard';
import CloudTwin from './pages/CloudTwin';
import NetworkTwin from './pages/NetworkTwin';
import Assets from './pages/Assets';
import Simulations from './pages/Simulations';

export default function App() {
  const [route, setRoute] = useState(window.location.hash);

  useEffect(() => {
    const updateRoute = () => setRoute(window.location.hash);
    window.addEventListener('hashchange', updateRoute);
    return () => window.removeEventListener('hashchange', updateRoute);
  }, []);

  if (route === '#network-twin') return <NetworkTwin />;
  if (route === '#assets' || route.startsWith('#assets/')) return <Assets />;
  if (route === '#network-analysis' || route === '#attack-paths') return <Simulations />;
  if (route === '#cloud-analysis') return <Simulations />;
  if (route === '#cloud-twin') return <CloudTwin />;
  return <Dashboard />;
}

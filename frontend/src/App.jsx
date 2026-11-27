import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '@contexts/AuthContext';
import { appRoutes } from '@/app/routes';
import './App.css';

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {appRoutes.map(({ path, element }) => (
            <Route key={path} path={path} element={element} />
          ))}
        </Routes>
      </Router>
    </AuthProvider>
  );
}

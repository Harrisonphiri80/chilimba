import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Loader from '../components/Loader.jsx';

export default function Home() {
  const { user, ready } = useAuth();
  if (!ready) return <Loader />;
  return <Navigate to={user ? '/groups' : '/welcome'} replace />;
}

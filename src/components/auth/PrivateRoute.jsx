import { Alert, Button } from 'react-bootstrap';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import useAuth from '../../contexts/useAuth';

export default function PrivateRoute({ allowedRoles }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user?.perfil)) {
    return (
      <main className="container py-5">
        <Alert variant="warning" role="alert">
          <Alert.Heading>Acesso restrito à equipe</Alert.Heading>
          <p>Entre com uma conta ativa de colaborador para abrir o painel.</p>
          <Button as={Link} to="/" variant="outline-primary">
            Voltar ao início
          </Button>
        </Alert>
      </main>
    );
  }

  return <Outlet />;
}

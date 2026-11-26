import { Routes, Route, Navigate } from 'react-router-dom';
import ToastLayout from '../components/layout/ToastLayout';
import MainLayout from '../components/layout/MainLayout';
import AuthLayout from '../components/layout/AuthLayout';
import PrivateRoute from '../components/auth/PrivateRoute';
import Home from '../views/Home';
import Login from '../views/Login';
import Cadastro from '../views/Cadastro';
import Agendamento from '../views/Agendamento';

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<ToastLayout />}>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Home />} />
          <Route element={<PrivateRoute />}>
            <Route path="/agendar" element={<Agendamento />} />
          </Route>
        </Route>

        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/cadastro" element={<Cadastro />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

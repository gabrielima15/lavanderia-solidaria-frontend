import { useNavigate } from 'react-router-dom';
import { AgendamentoModal } from '../../components/ui/AgendamentoModal';

export default function Agendamento() {
  const navigate = useNavigate();

  return (
    <AgendamentoModal
      isOpen
      onClose={() => navigate('/', { replace: true })}
    />
  );
}

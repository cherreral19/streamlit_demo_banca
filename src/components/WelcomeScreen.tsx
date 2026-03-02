import { GreenOrb } from './GreenOrb';

interface QuickAction {
  icon: string;
  label: string;
  query: string;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    icon: '📊',
    label: 'Resumen mensual',
    query: 'Muéstrame un resumen de mis transacciones agrupadas por mes',
  },
  {
    icon: '💸',
    label: 'Mayores gastos',
    query: '¿Cuáles son mis 5 mayores cargos?',
  },
  {
    icon: '📈',
    label: 'Gráfica de gastos',
    query:
      'Genera una gráfica de barras de mis gastos totales por tipo de movimiento',
  },
];

interface Props {
  onQuickAction: (query: string) => void;
}

export function WelcomeScreen({ onQuickAction }: Props) {
  return (
    <div className="welcome">
      <GreenOrb />

      <div className="welcome-text">
        <p className="welcome-hi">¡Hola! 👋</p>
        <p className="welcome-sub">¿En qué puedo ayudarte?</p>
      </div>

      <div className="quick-actions">
        {QUICK_ACTIONS.map((qa) => (
          <button
            key={qa.query}
            className="qa-card"
            onClick={() => onQuickAction(qa.query)}
          >
            <div className="qa-icon">{qa.icon}</div>
            <span className="qa-label">{qa.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

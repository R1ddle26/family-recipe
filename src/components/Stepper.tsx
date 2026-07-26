import { Minus, Plus } from "lucide-react";

interface StepperProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}

export function Stepper({ label, value, min = 0, max = 20, onChange }: StepperProps) {
  return (
    <div className="stepper" aria-label={label}>
      <span>{label}</span>
      <div className="stepper__controls">
        <button type="button" aria-label={`减少${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
          <Minus size={17} />
        </button>
        <output aria-live="polite">{value}</output>
        <button type="button" aria-label={`增加${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          <Plus size={17} />
        </button>
      </div>
    </div>
  );
}

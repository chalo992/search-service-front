export interface FrequencyPreset {
  label: string;
  minutes: number | null; // null = "Personalizada", el usuario ingresa los minutos a mano
}

export const CUSTOM_FREQUENCY_LABEL = 'Otra (elegir cada cuántos minutos)';

export const FREQUENCY_PRESETS: FrequencyPreset[] = [
  { label: 'Cada hora', minutes: 60 },
  { label: 'Cada 6 horas', minutes: 360 },
  { label: 'Una vez por día', minutes: 1440 },
  { label: 'Una vez por semana', minutes: 10080 },
  { label: CUSTOM_FREQUENCY_LABEL, minutes: null },
];

export function frequencyLabelFor(minutes: number): string {
  const preset = FREQUENCY_PRESETS.find((f) => f.minutes === minutes);
  if (preset) return preset.label;
  if (minutes % 1440 === 0) return `Cada ${minutes / 1440} días`;
  if (minutes % 60 === 0) return `Cada ${minutes / 60} horas`;
  return `Cada ${minutes} minutos`;
}

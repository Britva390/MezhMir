export const REVEAL_SPOILERS_TAB_FLAG = '__reveal_spoilers__';

export function shouldHideSpoilers(
  effectiveIsAdmin: boolean,
  hiddenTabs: string[]
): boolean {
  if (effectiveIsAdmin) return false;
  return !hiddenTabs.includes(REVEAL_SPOILERS_TAB_FLAG);
}

// Безопасный минимум фотоархива: только локации/руины и пустые камеры без лиц персонала и мутантов
export const ALLOWED_MINIMAL_PHOTO_IDS = new Set<string>([
  'photo-1332-cell',
  'photo-1338',
  'photo-6235',
  'photo-0912-cell',
  'photo-0945-cell',
  'photo-1004-cell',
  'photo-ruins-corridor',
  'photo-06',
  'photo-05',
]);

// В разделе "Сотрудники" оставляем только 1 базовую карточку дирекции (нужна по сюжету/CMD), скрывая остальных 19 сотрудников и охрану
export const ALLOWED_MINIMAL_STAFF_IDS = new Set<string>(['staff-d01']);

// В разделе "Подопытные" оставляем только 4 базовые камеры, скрывая всех мутантов, аномальных субъектов и проект ГРЕХ
export const ALLOWED_MINIMAL_PATIENT_IDS = new Set<string>([
  'person-0847',
  'person-0912',
  'person-0945',
  'person-1004',
]);

// В разделе "Классификация" скрываем детальные карточки высших мутаций, оставляя минимум
export const ALLOWED_MINIMAL_BIO_CODES = new Set<string>(['BIO-0', 'BIO-Z1']);

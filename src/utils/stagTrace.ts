export const STAG_DECAY_INTERVAL_SEC = 86400; // -25% каждые 24 часа (сутки) без подозрительной активности

export interface StagTraceInfo {
  percent: number;
  attempts: number;
  rawAttempts: number;
  decayedSteps: number;
  isDispatched: boolean;
  remainingToNextDecaySec: number;
  countdownText: string;
  stageLabel: string;
  description: string;
}

export function formatTraceCountdown(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hh = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  if (hh > 0) {
    return `${String(hh).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function getStagTraceInfo(
  hackerFlag: boolean,
  hackerAttempts: number,
  lastHackerAt?: string | null,
  nowMs: number = Date.now()
): StagTraceInfo {
  const rawAttempts = Math.min(
    4,
    Math.max(0, hackerAttempts || (hackerFlag ? 1 : 0))
  );

  if (!hackerFlag || rawAttempts === 0) {
    return {
      percent: 0,
      attempts: 0,
      rawAttempts: 0,
      decayedSteps: 0,
      isDispatched: false,
      remainingToNextDecaySec: 0,
      countdownText: '00:00',
      stageLabel: 'СИГНАЛ ЧИСТ',
      description: 'Подозрительной активности не зафиксировано.',
    };
  }

  let decayedSteps = 0;
  let remainingToNextDecaySec = STAG_DECAY_INTERVAL_SEC;

  if (lastHackerAt) {
    const lastMs = new Date(lastHackerAt).getTime();
    if (Number.isFinite(lastMs)) {
      const elapsedSec = Math.max(0, Math.floor((nowMs - lastMs) / 1000));
      decayedSteps = Math.floor(elapsedSec / STAG_DECAY_INTERVAL_SEC);
      const secIntoStep = elapsedSec % STAG_DECAY_INTERVAL_SEC;
      remainingToNextDecaySec = STAG_DECAY_INTERVAL_SEC - secIntoStep;
    }
  }

  const effectiveSteps = Math.max(0, rawAttempts - decayedSteps);
  if (effectiveSteps === 0) {
    return {
      percent: 0,
      attempts: 0,
      rawAttempts,
      decayedSteps,
      isDispatched: false,
      remainingToNextDecaySec: 0,
      countdownText: '00:00',
      stageLabel: 'СИГНАЛ ЧИСТ',
      description: 'След остыл: уровень поиска S.T.A.G. спал до 0%.',
    };
  }

  // Каждый шаг даёт +25% к определению местоположения (4 шага = 100%)
  const percent = Math.min(100, effectiveSteps * 25);
  const isDispatched = percent >= 100;
  const countdownText = formatTraceCountdown(remainingToNextDecaySec);

  if (isDispatched) {
    return {
      percent: 100,
      attempts: effectiveSteps,
      rawAttempts,
      decayedSteps,
      isDispatched: true,
      remainingToNextDecaySec,
      countdownText,
      stageLabel: '100% // КООРДИНАТЫ РАСКРЫТЫ',
      description:
        'S.T.A.G. полностью определили ваше местоположение! Данные переданы карательному отряду — на сервере за вами уже выдвинулась группа захвата.',
    };
  }

  if (percent >= 75) {
    return {
      percent,
      attempts: effectiveSteps,
      rawAttempts,
      decayedSteps,
      isDispatched: false,
      remainingToNextDecaySec,
      countdownText,
      stageLabel: `${percent}% // ПОЧТИ ТОЧНЫЙ ПЕЛЕНГ`,
      description:
        'S.T.A.G. вычислили ваш квадрат на Оленьем острове! Ещё одна ошибка пароля, провал взлома или быстрая выгрузка файлов — и на 100% отряд выйдет прямо за вами.',
    };
  }

  if (percent >= 50) {
    return {
      percent,
      attempts: effectiveSteps,
      rawAttempts,
      decayedSteps,
      isDispatched: false,
      remainingToNextDecaySec,
      countdownText,
      stageLabel: `${percent}% // ТРИАНГУЛЯЦИЯ СЕКТОРА`,
      description:
        'Радиопеленгаторы S.T.A.G. сузили зону поиска. Не ошибайтесь с паролями и не открывайте файлы слишком быстро, пока сигнал остывает.',
    };
  }

  return {
    percent,
    attempts: effectiveSteps,
    rawAttempts,
    decayedSteps,
    isDispatched: false,
    remainingToNextDecaySec,
    countdownText,
    stageLabel: `${percent}% // ПЕРВИЧНЫЙ РАДИОСЛЕД`,
    description:
      'Система безопасности S.T.A.G. зафиксировала подозрительную активность. Если не допускать ошибок и паузить между файлами, розыск спадёт сам по таймеру.',
  };
}

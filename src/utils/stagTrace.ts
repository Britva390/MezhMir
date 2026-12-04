export interface StagTraceInfo {
  percent: number;
  attempts: number;
  isDispatched: boolean;
  stageLabel: string;
  description: string;
}

export function getStagTraceInfo(
  hackerFlag: boolean,
  hackerAttempts: number
): StagTraceInfo {
  const attempts = Math.max(0, hackerAttempts || (hackerFlag ? 1 : 0));
  if (!hackerFlag || attempts === 0) {
    return {
      percent: 0,
      attempts: 0,
      isDispatched: false,
      stageLabel: 'СИГНАЛ ЧИСТ',
      description: 'Попыток взлома не зафиксировано.',
    };
  }

  // Каждый провал CMD даёт +25% к определению местоположения (4 провала = 100%)
  const percent = Math.min(100, attempts * 25);
  const isDispatched = percent >= 100;

  if (isDispatched) {
    return {
      percent: 100,
      attempts,
      isDispatched: true,
      stageLabel: '100% // КООРДИНАТЫ РАСКРЫТЫ',
      description:
        'S.T.A.G. полностью определили ваше местоположение! Данные переданы карательному отряду — на сервере за вами уже выдвинулась группа захвата.',
    };
  }

  if (percent >= 75) {
    return {
      percent,
      attempts,
      isDispatched: false,
      stageLabel: `${percent}% // ПОЧТИ ТОЧНЫЙ ПЕЛЕНГ`,
      description:
        'S.T.A.G. вычислили ваш квадрат на Оленьем острове! Ещё одна неудачная попытка взлома — и на 100% отряд на сервере выйдет прямо за вами.',
    };
  }

  if (percent >= 50) {
    return {
      percent,
      attempts,
      isDispatched: false,
      stageLabel: `${percent}% // ТРИАНГУЛЯЦИЯ СЕКТОРА`,
      description:
        'Радиопеленгаторы S.T.A.G. сузили зону поиска. При достижении 100% ваши координаты будут переданы отряду на сервере.',
    };
  }

  return {
    percent,
    attempts,
    isDispatched: false,
    stageLabel: `${percent}% // ПЕРВИЧНЫЙ РАДИОСЛЕД`,
    description:
      'Зафиксирован сигнал несанкционированного взлома CMD. Чем больше провалов — тем точнее S.T.A.G. определят ваше местоположение (100% = выезд отряда на сервере).',
  };
}

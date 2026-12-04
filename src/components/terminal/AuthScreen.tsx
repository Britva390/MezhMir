import { useState } from 'react';
import {
  Biohazard,
  User,
  KeyRound,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  ShieldAlert,
  Database,
  CheckCircle2,
  StickyNote,
} from 'lucide-react';
import { TERMINAL_CONFIG } from '../../config/terminalData';
import { isSupabaseConfigured } from '../../config/supabaseConfig';
import { usePlayerAuth } from '../../context/PlayerAuthContext';
import { StagBrandLogo } from './StagBrandLogo';

export function AuthScreen() {
  const { login, register, siteSettings } = usePlayerAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const cloudConnected = isSupabaseConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res =
        mode === 'login'
          ? await login(username, password)
          : await register(username, password);
      if (res.error) {
        setError(res.error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#050709] p-4 sm:p-8">
      <div className="lab-grid pointer-events-none absolute inset-0 opacity-70" />
      <div className="crt-scanlines pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[140px]" />
      <div className="pointer-events-none absolute right-0 bottom-0 h-80 w-80 rounded-full bg-red-600/10 blur-[140px]" />

      {/* Top Bezel */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3 font-mono-tech text-[11px] text-slate-400">
        <div className="flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          <span className="text-slate-200">{TERMINAL_CONFIG.instituteName}</span>
        </div>
        <div className="flex items-center gap-2">
          <Database className="h-3.5 w-3.5 text-emerald-400" />
          <span className={cloudConnected ? 'text-emerald-400' : 'text-amber-300'}>
            {cloudConnected ? 'БД: SUPABASE CLOUD' : 'БД: ЛОКАЛЬНЫЙ РЕЖИМ'}
          </span>
        </div>
      </div>

      {/* Main Card */}
      <div className="relative z-10 mx-auto my-8 w-full max-w-md">
        <div className="lab-panel rounded-lg p-6 sm:p-8">
          <div className="mb-4 flex items-center justify-between border-b border-slate-800/80 pb-3.5">
            <StagBrandLogo className="h-7 w-auto sm:h-8" />
            <span className="font-mono-tech rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[9px] text-emerald-300 uppercase">
              АРМ-04
            </span>
          </div>

          <div className="flex items-center gap-3.5 border-b border-slate-800 pb-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-emerald-500/35 bg-emerald-500/10 text-emerald-400">
              <Biohazard className="h-6 w-6" />
            </div>
            <div>
              <div className="font-mono-tech text-[10px] tracking-[0.2em] text-emerald-400 uppercase">
                MEZHMIR // VIRUS RP
              </div>
              <h1 className="font-display text-2xl font-bold tracking-wide text-white uppercase">
                Учётная запись игрока
              </h1>
            </div>
          </div>

          {/* Mode Tabs */}
          {siteSettings.maintenanceMode && (
            <div className="mt-4 rounded border border-amber-500/45 bg-amber-500/10 px-3 py-2.5 font-mono-tech text-[11px] text-amber-200">
              РЕЖИМ ТЕХРАБОТ АКТИВЕН: вход открыт только для администраторов.
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-2 rounded border border-slate-800 bg-black/50 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded py-2 font-mono-tech text-xs font-semibold uppercase transition-colors ${
                mode === 'login'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Вход</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded py-2 font-mono-tech text-xs font-semibold uppercase transition-colors ${
                mode === 'register'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Регистрация</span>
            </button>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs leading-relaxed text-emerald-100/85">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Все пароли к терминалу, разделам, группировкам и схронам, которые вы откроете,
              навсегда сохранятся в вашем аккаунте — вводить их повторно не потребуется.
            </span>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="auth-username"
                className="font-mono-tech mb-1.5 flex items-center gap-1.5 text-xs text-slate-300 uppercase"
              >
                <User className="h-3.5 w-3.5 text-emerald-400" />
                <span>Логин / Позывной</span>
              </label>
              <input
                id="auth-username"
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Например: Ворон-07"
                autoComplete="username"
                autoFocus
                className="font-mono-tech w-full rounded border border-slate-700 bg-[#05080b] px-3.5 py-3 text-sm text-emerald-200 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="font-mono-tech mb-1.5 flex items-center justify-between text-xs text-slate-300 uppercase"
              >
                <span className="flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Пароль аккаунта</span>
                </span>
                <span className="text-[10px] text-slate-500">мин. 6 символов</span>
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Введите пароль..."
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="font-mono-tech w-full rounded border border-slate-700 bg-[#05080b] py-3 pr-10 pl-3.5 text-sm text-emerald-200 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer p-1 text-slate-500 hover:text-slate-200"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded border border-red-500/40 bg-red-500/10 px-3 py-2.5 font-mono-tech text-xs text-red-300">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="font-mono-tech flex w-full cursor-pointer items-center justify-center gap-2 rounded bg-emerald-600 px-5 py-3 text-xs font-bold tracking-[0.16em] text-white uppercase shadow-[0_0_24px_rgba(16,185,129,0.25)] transition-all hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {mode === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              <span>
                {submitting
                  ? 'ПОДКЛЮЧЕНИЕ...'
                  : mode === 'login'
                    ? 'Войти в терминал'
                    : 'Зарегистрироваться и войти'}
              </span>
            </button>
          </form>

          {!cloudConnected && TERMINAL_CONFIG.showDemoStickyNote && (
            <div className="mt-5 rounded border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-100/90">
              <div className="flex items-start gap-2">
                <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div className="space-y-1">
                  <div className="font-mono-tech text-[10px] font-bold text-amber-300 uppercase">
                    Локальный демо-режим (до подключения Supabase)
                  </div>
                  <div className="text-[11px] text-amber-100/80">
                    Тестовый вход Админа: логин{' '}
                    <code className="rounded bg-black/50 px-1 text-amber-200">admin</code>, пароль{' '}
                    <code className="rounded bg-black/50 px-1 text-amber-200">admin123</code>.
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setUsername('admin');
                      setPassword('admin123');
                      setError('');
                    }}
                    className="font-mono-tech mt-1 cursor-pointer rounded border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 text-[10px] font-semibold text-amber-200 uppercase hover:bg-amber-400/25"
                  >
                    Подставить вход Админа
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="relative z-10 mx-auto w-full max-w-4xl border-t border-slate-800/80 pt-3 text-center font-mono-tech text-[10px] tracking-wider text-slate-500 uppercase">
        АРМ-04 «ГОРИЗОНТ» // ВСЕ ДЕЙСТВИЯ ПОЛЬЗОВАТЕЛЕЙ РЕГИСТРИРУЮТСЯ СИСТЕМОЙ БЕЗОПАСНОСТИ
      </div>
    </div>
  );
}

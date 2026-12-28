import React, { useState } from 'react';
import { Lock, ArrowRight, AlertCircle, KeyRound, Flame } from 'lucide-react';
import { useAuth } from '../../application/AuthContext';
import { useLanguage } from '../../application/LanguageContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    setIsLoading(true);
    try {
      await login({ email: username.trim(), password });
    } catch (err: any) {
      setError(err.message === 'Invalid email or password.' ? t('loginErrorWrongCreds') : err.message || (language === 'vi' ? 'Đăng nhập thất bại' : 'Login failed'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFBFC] flex items-center justify-center p-4 selection:bg-[#5D5FEF] selection:text-white font-poppins relative">
      {/* Language Switcher in Top-Right Corner */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
        <button
          type="button"
          onClick={toggleLanguage}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#EFF1F6] bg-white hover:bg-[#F9FAFB] text-xs font-bold text-[#151D48] shadow-sm transition-all cursor-pointer"
        >
          {language === 'vi' ? (
            <>
              <span className="w-4 h-3 bg-red-600 rounded-[2px] inline-flex items-center justify-center text-[7px] text-yellow-300">★</span>
              <span>VIE (VN)</span>
            </>
          ) : (
            <>
              <span className="w-4 h-3 bg-blue-700 rounded-[2px] inline-flex items-center justify-center text-[7px] text-white">EN</span>
              <span>ENG (US)</span>
            </>
          )}
        </button>
      </div>

      <div className="w-full max-w-md bg-white rounded-[24px] shadow-[0px_10px_35px_rgba(237,242,246,0.8)] border border-[#EFF1F6] p-8 sm:p-10 animate-in fade-in zoom-in-95 duration-200">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-14 h-14 rounded-[20px] bg-[#5D5FEF] flex items-center justify-center shadow-[0px_6px_20px_rgba(93,95,239,0.35)] text-white mb-4">
            <Flame className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-[#151D48] tracking-tight">{t('loginPortalTitle')}</h2>
          <p className="text-xs text-[#737791] mt-1.5">
            {t('loginPortalSub')}
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-6 p-3.5 rounded-xl bg-[#FFE2E5] border border-[#FA5A7D]/20 text-[#FA5A7D] text-xs font-semibold flex items-center gap-2.5 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label={t('loginUserLabel')}
            type="text"
            autoComplete="username"
            value={username}
            onChange={e => setUsername(e.target.value)}
            icon={<KeyRound className="w-4 h-4" />}
            required
          />

          <Input
            label={t('loginPassLabel')}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            icon={<Lock className="w-4 h-4" />}
            required
          />

          <Button
            type="submit"
            variant="primary"
            className="w-full mt-4 py-3"
            isLoading={isLoading}
            icon={<ArrowRight className="w-4 h-4" />}
            iconPosition="right"
          >
            {t('loginBtn')}
          </Button>
        </form>

        {/* Notice for MindPhoenix Users */}
        <div className="mt-6 p-3 rounded-xl bg-[#F8F9FA] text-center border border-[#EFF1F6]">
          <p className="text-[11px] text-[#737791]">
            🔒 {language === 'vi' ? 'Trang Admin không mở đăng ký tự do. Học sinh / người dùng hãy truy cập website chính' : 'Admin portal does not support public registration. Students and visitors should access the main portal at'}{' '}
            <strong className="text-[#151D48]">mindphoenix.xyz</strong>.
          </p>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useRef, useEffect, Suspense, lazy } from 'react';
import { motion, AnimatePresence, useScroll, useTransform } from 'framer-motion';
import { Menu, X, Heart, Sparkles, Zap, Shield, MessageCircle, LogIn, LogOut, User as UserIcon, Loader2 } from 'lucide-react';
import InputForm from './components/InputForm';
import MatrixVisual from './components/MatrixVisual';
import OracleHub from './components/OracleHub';

// Lazy load heavy sections to improve initial bundle size and load time
const OrderSection = lazy(() => import('./components/OrderSection'));
const AnalysisResults = lazy(() => import('./components/AnalysisResults'));
const NumerologistChat = lazy(() => import('./components/NumerologistChat'));
const TarotSection = lazy(() => import('./components/TarotSection'));
const AstrologySection = lazy(() => import('./components/AstrologySection'));
const CompatibilitySection = lazy(() => import('./components/CompatibilitySection'));
const ProfileSection = lazy(() => import('./components/ProfileSection'));
const LiveVoiceChat = lazy(() => import('./components/LiveVoiceChat'));

import { calculateMatrix } from './services/numerologyUtils';
import { getAstrologyData } from './services/astrologyUtils';
import { generateAnalysis, generateAstrologyAnalysis, generateMysticalBackground } from './services/geminiService';
import { UserInput, MatrixNumbers, AnalysisResult, AstrologyResult, AstrologyData, SavedCalculation, TarotReading, CompatibilityResult } from './types';
import { useAuth } from './hooks/useAuth';
import { useFirestore } from './hooks/useFirestore';
import { useUIPreferences } from './src/hooks/usePreferences';
import { AudioProvider } from './src/hooks/useGlobalAudio';

const App: React.FC = () => {
  const { user, signIn, signOut, loading: authLoading } = useAuth();
  const { calculations: dbCalculations, saveCalculation, deleteCalculation, loading: dbLoading } = useFirestore(user?.uid);
  const [prefs] = useUIPreferences();

  const [matrix, setMatrix] = useState<MatrixNumbers | null>(null);
  const [astrology, setAstrology] = useState<AstrologyData | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [userInput, setUserInput] = useState<UserInput | null>(null);
  const [loading, setLoading] = useState(false);
  const [isAppReady, setIsAppReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bgImage, setBgImage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'matrix' | 'astrology' | 'compatibility' | 'tarot' | 'profile'>('matrix');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [localCalculations, setLocalCalculations] = useState<SavedCalculation[]>([]);
  
  const savedCalculations = user ? dbCalculations : localCalculations;
  
  const { scrollY } = useScroll();
  const y1 = useTransform(scrollY, [0, 1000], [0, 200]);
  const y2 = useTransform(scrollY, [0, 1000], [0, -150]);
  const heroOpacity = useTransform(scrollY, [0, 600], [1, 0]);
  const heroY = useTransform(scrollY, [0, 600], [0, 200]);
  
  const calculatorRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const tarotRef = useRef<HTMLDivElement>(null);
  const astroRef = useRef<HTMLDivElement>(null);
  const compatRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
  }, [isMenuOpen]);

  useEffect(() => {
    try {
      const savedInput = localStorage.getItem('chubuk_user_input');
      const savedMatrix = localStorage.getItem('chubuk_matrix_data');
      const savedHistory = localStorage.getItem('chubuk_history');
      
      if (savedInput && savedMatrix) {
        const input = JSON.parse(savedInput);
        setUserInput(input);
        setMatrix(JSON.parse(savedMatrix));
        setAstrology(getAstrologyData(input.birthDate));
      }

      if (savedHistory) {
        setLocalCalculations(JSON.parse(savedHistory));
      }
      
      // Ensure app is ready as soon as possible
      setIsAppReady(true);
    } catch (e) { 
      console.error(e);
      setIsAppReady(true);
    }
  }, []);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleCalculate = async (input: UserInput) => {
    setLoading(true);
    setError(null);
    setAnalysis(null);
    setMatrix(null);
    setAstrology(null);
    setUserInput(input);
    try {
      const calculatedMatrix = calculateMatrix(input.birthDate);
      const calculatedAstro = getAstrologyData(input.birthDate);
      setMatrix(calculatedMatrix);
      setAstrology(calculatedAstro);
      
      localStorage.setItem('chubuk_user_input', JSON.stringify(input));
      localStorage.setItem('chubuk_matrix_data', JSON.stringify(calculatedMatrix));
      
      const [aiResult, astroResult] = await Promise.all([
        generateAnalysis(input, calculatedMatrix),
        generateAstrologyAnalysis(input, calculatedAstro)
      ]);
      
      setAnalysis(aiResult);
      
      // Save to history
      const newCalc: SavedCalculation = {
        id: Date.now().toString(),
        timestamp: Date.now(),
        input,
        matrix: calculatedMatrix,
        astrology: calculatedAstro,
        analysis: aiResult,
        astrologyResult: astroResult
      };
      const updatedHistory = [newCalc, ...savedCalculations.slice(0, 19)]; // Keep last 20
      if (user) {
        await saveCalculation(newCalc);
      } else {
        setLocalCalculations(updatedHistory);
        localStorage.setItem('chubuk_history', JSON.stringify(updatedHistory));
      }

      showToast("Энергии и звезды рассчитаны");
      
      generateMysticalBackground(input.name).then(img => {
        if (img) setBgImage(img);
      });

      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    } catch (err) {
      setError("Энергии не ответили. Попробуйте снова.");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCalculation = (calc: SavedCalculation) => {
    setUserInput(calc.input);
    setMatrix(calc.matrix);
    setAstrology(calc.astrology);
    setAnalysis(null);
    setActiveTab('matrix');
    localStorage.setItem('chubuk_user_input', JSON.stringify(calc.input));
    localStorage.setItem('chubuk_matrix_data', JSON.stringify(calc.matrix));
    showToast(`Загружен расчет для ${calc.input.name}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteCalculation = async (id: string) => {
    if (user) {
      await deleteCalculation(id);
    } else {
      const updatedHistory = localCalculations.filter(c => c.id !== id);
      setLocalCalculations(updatedHistory);
      localStorage.setItem('chubuk_history', JSON.stringify(updatedHistory));
    }
  };

  const saveReading = async (reading: { tarot?: TarotReading, compatibility?: CompatibilityResult }) => {
    const newCalc: SavedCalculation = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      input: userInput || { name: 'Неизвестный', birthDate: '', gender: 'female' },
      matrix: matrix || { day: 0, month: 0, year: 0, bottom: 0, center: 0, sky: 0, earth: 0, destiny: 0 },
      astrology: astrology || { zodiacSign: '', element: '', planet: '', house: 0, traits: [] },
      tarotReading: reading.tarot,
      compatibilityResult: reading.compatibility
    };
    
    if (user) {
      await saveCalculation(newCalc);
    } else {
      const updatedHistory = [newCalc, ...localCalculations.slice(0, 19)];
      setLocalCalculations(updatedHistory);
      localStorage.setItem('chubuk_history', JSON.stringify(updatedHistory));
    }
    showToast("Гадание сохранено в профиль");
  };

  const handleClearProfile = () => {
    localStorage.removeItem('chubuk_user_input');
    localStorage.removeItem('chubuk_matrix_data');
    setUserInput(null);
    setMatrix(null);
    setAstrology(null);
    setAnalysis(null);
    showToast("Данные профиля сброшены");
  };

  const navItems = [
    { id: 'matrix', label: 'Матрица' },
    { id: 'astrology', label: 'Астрология' },
    { id: 'compatibility', label: 'Совместимость' },
    { id: 'tarot', label: 'Таро' },
    { id: 'profile', label: 'Профиль' },
  ] as const;

  if (!isAppReady || authLoading) {
    return (
      <div className="min-h-screen bg-cosmic-gradient flex flex-col items-center justify-center text-amber-500">
        <motion.div 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative w-24 h-24 mb-8"
        >
          <div className="absolute inset-0 border-2 border-amber-500/20 rounded-full"></div>
          <div className="absolute inset-0 border-2 border-amber-500 rounded-full border-t-transparent animate-spin"></div>
          <div className="absolute inset-0 flex items-center justify-center font-serif text-3xl font-bold">C</div>
        </motion.div>
        <motion.p 
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="text-xs uppercase tracking-[0.3em] font-bold"
        >
          Настройка частот...
        </motion.p>
      </div>
    );
  }

  return (
    <AudioProvider>
      <div ref={topRef} className="min-h-screen font-sans bg-cosmic-gradient text-slate-100 overflow-x-hidden relative">
      <div className={`fixed top-24 right-6 z-[60] bg-green-900/90 text-green-100 px-6 py-3 rounded-xl backdrop-blur-md border border-green-500/30 shadow-2xl transition-all duration-500 ${toastMessage ? 'translate-x-0 opacity-100' : 'translate-x-[200%] opacity-0'}`}>
        <span className="font-medium text-sm">{toastMessage}</span>
      </div>

      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden no-print">
         {bgImage && (
            <div className="absolute inset-0 z-0 opacity-40 animate-fade-in" style={{ backgroundImage: `url(${bgImage})`, backgroundSize: 'cover', backgroundPosition: 'center' }}></div>
         )}
         <motion.div style={{ y: y1 }} className="absolute top-[-20%] left-[-10%] w-[70%] h-[70%] bg-purple-900/10 rounded-full blur-[120px] will-change-transform"></motion.div>
         <motion.div style={{ y: y2 }} className="absolute bottom-[-20%] right-[-10%] w-[70%] h-[70%] bg-amber-600/10 rounded-full blur-[120px] will-change-transform"></motion.div>
      </div>

      <Suspense fallback={null}>
        <NumerologistChat userInput={userInput} matrix={matrix} astrology={astrology} />
      </Suspense>

      <header className="sticky top-0 z-50 bg-[#050a14]/80 backdrop-blur-xl border-b border-white/5 no-print">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => { setActiveTab('matrix'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 flex items-center justify-center font-serif text-black font-bold text-xl shadow-lg">C</div>
            <h1 className="text-xl md:text-2xl font-serif tracking-widest">CATHARSIS <span className="text-amber-500">MATRIX</span></h1>
          </div>
          
          {/* Desktop Nav */}
          <nav className="hidden md:flex gap-8 items-center text-xs font-bold text-slate-400 uppercase tracking-widest">
            {navItems.map(item => (
              <button 
                key={item.id}
                onClick={() => setActiveTab(item.id)} 
                className={`transition-colors ${activeTab === item.id ? 'text-amber-400' : 'hover:text-amber-400'}`}
              >
                {item.label}
              </button>
            ))}
            
            {user ? (
              <div className="flex items-center gap-4 pl-4 border-l border-white/10">
                <div className="flex items-center gap-2">
                  {user.photoURL ? (
                    <img src={user.photoURL} alt={user.displayName || ''} className="w-8 h-8 rounded-full border border-amber-500/30" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-500">
                      <UserIcon size={16} />
                    </div>
                  )}
                  <span className="text-[10px] text-slate-300 normal-case font-medium">{user.displayName?.split(' ')[0]}</span>
                </div>
                <button onClick={() => signOut()} className="p-2 hover:text-red-400 transition-colors">
                  <LogOut size={18} />
                </button>
              </div>
            ) : (
              <button 
                onClick={() => signIn()}
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-500 hover:bg-amber-500 hover:text-black transition-all"
              >
                <LogIn size={16} />
                <span>Войти</span>
              </button>
            )}
          </nav>

          {/* Mobile Menu Button */}
          <button 
            className="md:hidden p-2 text-slate-400 hover:text-amber-400 transition-colors"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed inset-0 z-40 bg-[#050a14] pt-24 px-6 md:hidden"
          >
            <nav className="flex flex-col gap-6 items-center">
              {navItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setIsMenuOpen(false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`text-2xl font-serif tracking-widest transition-colors ${activeTab === item.id ? 'text-amber-400' : 'text-slate-400'}`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
            
            <div className="mt-12 pt-12 border-t border-white/5 text-center">
              <p className="text-amber-500/40 font-serif text-sm uppercase tracking-widest">Catharsis Matrix System</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="relative z-10 container mx-auto px-4 py-16 md:py-24 flex flex-col items-center">
        <Suspense fallback={
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <Loader2 className="w-10 h-10 text-amber-500 animate-spin" />
            <p className="text-amber-500/60 text-xs uppercase tracking-widest">Загрузка раздела...</p>
          </div>
        }>
          {activeTab === 'matrix' ? (
            <>
              <motion.div style={{ y: heroY, opacity: heroOpacity }} className="text-center max-w-4xl mb-16 no-print">
                <div className="inline-block px-4 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-500 text-xs font-bold uppercase mb-6 animate-pulse">Портал Самопознания</div>
                <h2 className="text-5xl md:text-7xl font-serif text-transparent bg-clip-text bg-gradient-to-b from-amber-100 to-amber-600 mb-8">Матрица Судьбы</h2>
                <p className="text-lg text-slate-400 font-light max-w-2xl mx-auto">Древние знания в цифровом воплощении.</p>
              </motion.div>

              <div ref={calculatorRef} className="w-full max-w-4xl grid md:grid-cols-2 gap-12 items-start mb-24">
                 <InputForm onSubmit={handleCalculate} isLoading={loading} />
                 <div className="flex items-center justify-center min-h-[400px]">
                   {matrix ? <MatrixVisual matrix={matrix} userInput={userInput} /> : <div className="text-center opacity-30">Рассчитайте матрицу</div>}
                 </div>
              </div>

              {analysis && (
                <div ref={resultsRef} className="w-full animate-fade-in-up">
                  <AnalysisResults analysis={analysis} userInput={userInput} matrix={matrix} astrology={astrology} />
                  <OrderSection onDownload={() => window.print()} isVisible={true} />
                </div>
              )}
            </>
          ) : activeTab === 'astrology' ? (
            <AstrologySection userInput={userInput} />
          ) : activeTab === 'compatibility' ? (
            <CompatibilitySection 
              user1={{ input: userInput, matrix, astrology }} 
              onSave={() => {}} 
            />
          ) : activeTab === 'tarot' ? (
            <TarotSection userInput={userInput} matrix={matrix} onSave={() => {}} />
          ) : (
            <div ref={profileRef} className="w-full">
              <ProfileSection 
                userInput={userInput} 
                savedCalculations={savedCalculations}
                onSelectCalculation={handleSelectCalculation}
                onDeleteCalculation={handleDeleteCalculation}
                onClearProfile={handleClearProfile}
              />
            </div>
          )}
        </Suspense>
      </main>

      <footer className="relative z-10 border-t border-white/5 bg-black/60 py-12 no-print text-center">
        <p className="text-amber-500/40 font-serif text-sm">CATHARSIS MATRIX SYSTEM</p>
      </footer>
    </div>
    </AudioProvider>
  );
};

export default App;


import React, { useState } from 'react';
import { UserInput, MatrixNumbers, AstrologyData, CompatibilityResult, TarotCard, RelationshipType } from '../types';
import { calculateMatrix } from '../services/numerologyUtils';
import { getAstrologyData } from '../services/astrologyUtils';
import { generateCompatibilityAnalysis, FULL_TAROT_DECK, getSpeech, decodeAudioData, VOICE_OPTIONS, generateFullAudioAnalysisText } from '../services/geminiService';
import { Heart, Users, Sparkles, Zap, Shield, MessageCircle, Eye, Volume2, VolumeX, Loader2, Download, Briefcase, UserPlus, HelpCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { downloadAudioForCalculation, downloadFullAudioAnalysis } from '../services/exportUtils';
import { useGlobalAudio } from '../src/hooks/useGlobalAudio';

interface CompatibilitySectionProps {
  user1: {
    input: UserInput | null;
    matrix: MatrixNumbers | null;
    astrology: AstrologyData | null;
  };
  onSave: (result: CompatibilityResult) => void;
}

const CompatibilitySection: React.FC<CompatibilitySectionProps> = ({ user1, onSave }) => {
  const [partnerName, setPartnerName] = useState('');
  const [partnerBirthDate, setPartnerBirthDate] = useState('');
  const [partnerGender, setPartnerGender] = useState<'male' | 'female'>('female');
  const [relationshipType, setRelationshipType] = useState<RelationshipType>('love');
  const [loading, setLoading] = useState(false);
  const [isGeneratingFullAudio, setIsGeneratingFullAudio] = useState(false);
  const [result, setResult] = useState<CompatibilityResult | null>(null);
  const [selectedVoice, setSelectedVoice] = useState(VOICE_OPTIONS[0].name);

  const { playingId, loadingId, setLoadingId, playAudio, stopAudio, error: audioError } = useGlobalAudio();

  const handleDownloadAudio = async (text: string, title: string) => {
    const dlId = `dl_${title}`;
    setLoadingId(dlId);
    try {
      await downloadAudioForCalculation(text, `compatibility_${title}`);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingId(null);
    }
  };

  const playInterpretation = async () => {
    if (!result) return;
    
    const textToSpeak = `
      ${result.introduction}. 
      Энергия вашего союза: ${result.matrixCompatibility.description}. 
      Астрологическая синергия: ${result.astrologySynergy.description}. 
      ${result.tarotAspect ? `Карта единства: ${result.tarotAspect.card.name}. ${result.tarotAspect.interpretation}.` : ''}
      ${result.sections.map(s => `${s.title}: ${s.content}`).join('. ')}
      Совет от Чубук: ${result.advice}
    `;
    
    playAudio(textToSpeak, 'compatibility', selectedVoice);
  };

  const isPlaying = playingId === 'compatibility';
  const isAudioLoading = loadingId === 'compatibility';

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user1.input || !user1.matrix || !user1.astrology) return;
    if (!partnerName || !partnerBirthDate) return;

    setLoading(true);
    try {
      const partnerMatrix = calculateMatrix(partnerBirthDate);
      const partnerAstro = getAstrologyData(partnerBirthDate);
      
      // Select a random card for the union
      const randomIndex = Math.floor(Math.random() * FULL_TAROT_DECK.length);
      const unionCard: TarotCard = {
        id: randomIndex,
        name: FULL_TAROT_DECK[randomIndex],
        meaning: '...'
      };

      const partnerData = {
        name: partnerName,
        matrix: partnerMatrix,
        astrology: partnerAstro
      };

      const userData = {
        name: user1.input.name,
        matrix: user1.matrix,
        astrology: user1.astrology
      };

      const analysis = await generateCompatibilityAnalysis(userData, partnerData, relationshipType, unionCard);
      setResult(analysis);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleFullAudioAnalysis = async () => {
    if (!result || !user1.input || !user1.matrix || !user1.astrology) return;
    
    const dlId = 'full_audio_comp_dl';
    setLoadingId(dlId);
    setIsGeneratingFullAudio(true);
    try {
      const partnerMatrix = calculateMatrix(partnerBirthDate);
      const partnerAstro = getAstrologyData(partnerBirthDate);
      
      await downloadFullAudioAnalysis('compatibility', {
        user1: { name: user1.input.name, matrix: user1.matrix, astrology: user1.astrology },
        user2: { name: partnerName, matrix: partnerMatrix, astrology: partnerAstro },
        relationshipType
      }, `chubuk_compatibility_${user1.input.name}_${partnerName}`);
    } catch (error) {
      console.error(error);
    } finally {
      setIsGeneratingFullAudio(false);
      setLoadingId(null);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto space-y-12">
      <div className="text-center space-y-4">
        <div className="inline-flex p-3 rounded-2xl bg-pink-500/10 border border-pink-500/20 text-pink-500 mb-2">
          <Heart size={32} />
        </div>
        <h2 className="text-4xl md:text-5xl font-serif text-white">Совместимость Душ</h2>
        <p className="text-slate-400 max-w-2xl mx-auto">
          Узнайте, как ваши энергии переплетаются с энергиями вашего партнера. 
          Матрица Судьбы, Звезды и Таро откроют тайну вашего союза.
        </p>
      </div>

      {!result && (
        <div className="space-y-12">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-8 md:p-12 max-w-2xl mx-auto shadow-2xl"
          >
            <form onSubmit={handleCalculate} className="space-y-8">
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-amber-500 uppercase tracking-widest ml-1">Имя Партнера</label>
                  <input
                    type="text"
                    value={partnerName}
                    onChange={(e) => setPartnerName(e.target.value)}
                    placeholder="Введите имя"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-amber-500 uppercase tracking-widest ml-1">Дата Рождения</label>
                  <input
                    type="date"
                    value={partnerBirthDate}
                    onChange={(e) => setPartnerBirthDate(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-center gap-4">
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setPartnerGender(g)}
                    className={`px-6 py-2 rounded-full text-sm font-bold transition-all ${
                      partnerGender === g 
                        ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/20' 
                        : 'bg-white/5 text-slate-400 hover:bg-white/10'
                    }`}
                  >
                    {g === 'male' ? 'Мужчина' : 'Женщина'}
                  </button>
                ))}
              </div>

              <div className="space-y-4">
                <label className="block text-xs font-bold text-amber-500 uppercase tracking-widest text-center">Тип отношений</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { id: 'love', label: 'Любовь', icon: <Heart size={16} /> },
                    { id: 'business', label: 'Бизнес', icon: <Briefcase size={16} /> },
                    { id: 'family', label: 'Семья', icon: <Users size={16} /> },
                    { id: 'friendship', label: 'Дружба', icon: <UserPlus size={16} /> }
                  ].map((type) => (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => setRelationshipType(type.id as RelationshipType)}
                      className={`flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all ${
                        relationshipType === type.id
                          ? 'bg-amber-500/20 border-amber-500 text-amber-100'
                          : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
                      }`}
                    >
                      {type.icon}
                      <span className="text-[10px] font-bold uppercase tracking-tighter">{type.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !user1.input}
                className="w-full bg-gradient-to-r from-amber-600 to-amber-400 hover:from-amber-500 hover:to-amber-300 text-white font-bold py-4 rounded-xl shadow-xl shadow-amber-900/20 transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <>
                    <Sparkles size={20} />
                    <span>Рассчитать Совместимость</span>
                  </>
                )}
              </button>
              
              {!user1.input && (
                <p className="text-center text-xs text-red-400">Сначала рассчитайте свою матрицу на главной вкладке</p>
              )}
            </form>
          </motion.div>

          {/* Methodology Explanation Section */}
          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            <div className="bg-white/5 border border-white/5 rounded-3xl p-8 space-y-4">
              <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-400">
                <Users size={24} />
              </div>
              <h4 className="text-xl font-serif text-white">Матрица Судьбы</h4>
              <p className="text-sm text-slate-400 leading-relaxed">
                Анализ взаимодействия ваших личных энергий. Мы рассчитываем "Энергию Союза" — общее предназначение вашей пары и кармические задачи, которые вам предстоит решить вместе.
              </p>
            </div>

            <div className="bg-white/5 border border-white/5 rounded-3xl p-8 space-y-4">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400">
                <Sparkles size={24} />
              </div>
              <h4 className="text-xl font-serif text-white">Астрология</h4>
              <p className="text-sm text-slate-400 leading-relaxed">
                Синастрия ваших знаков зодиака и стихий. Мы смотрим, как ваши планеты-покровители резонируют друг с другом, создавая гармонию или точки роста в отношениях.
              </p>
            </div>

            <div className="bg-white/5 border border-white/5 rounded-3xl p-8 space-y-4">
              <div className="w-12 h-12 rounded-xl bg-rose-500/10 flex items-center justify-center text-rose-400">
                <Eye size={24} />
              </div>
              <h4 className="text-xl font-serif text-white">Арканы Таро</h4>
              <p className="text-sm text-slate-400 leading-relaxed">
                Высший духовный аспект. Мы вытягиваем "Карту Единства", которая описывает текущее состояние вашего союза и дает глубокое символическое напутствие от Оракула.
              </p>
            </div>
          </div>
        </div>
      )}

      <AnimatePresence>
        {result && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-12"
          >
            {/* Summary Cards */}
            <div className="grid md:grid-cols-3 gap-6">
              <div className="bg-gradient-to-br from-purple-900/40 to-black/40 backdrop-blur-xl border border-white/10 rounded-3xl p-6 space-y-4 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Zap size={80} />
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center text-purple-400 border border-purple-500/30">
                    <span className="text-2xl font-serif font-bold">{result.matrixCompatibility.commonEnergy}</span>
                  </div>
                  <div>
                    <h3 className="text-lg font-serif text-white">Матрица</h3>
                    <p className="text-[10px] text-purple-400 uppercase tracking-widest font-bold">Энергия Союза</p>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed italic">
                  "{result.matrixCompatibility.description}"
                </p>
              </div>

              <div className="bg-gradient-to-br from-amber-900/40 to-black/40 backdrop-blur-xl border border-white/10 rounded-3xl p-6 space-y-4 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Sparkles size={80} />
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400 border border-amber-500/30">
                    <span className="text-2xl font-serif font-bold">{result.astrologySynergy.score}%</span>
                  </div>
                  <div>
                    <h3 className="text-lg font-serif text-white">Астрология</h3>
                    <p className="text-[10px] text-amber-400 uppercase tracking-widest font-bold">Синергия Звезд</p>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed italic">
                  "{result.astrologySynergy.description}"
                </p>
              </div>

              {result.tarotAspect && (
                <div className="bg-gradient-to-br from-rose-900/40 to-black/40 backdrop-blur-xl border border-white/10 rounded-3xl p-6 space-y-4 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                    <Eye size={80} />
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-rose-500/20 flex items-center justify-center text-rose-400 border border-rose-500/30">
                      <Heart size={24} />
                    </div>
                    <div>
                      <h3 className="text-lg font-serif text-white">Таро</h3>
                      <p className="text-[10px] text-rose-400 uppercase tracking-widest font-bold">{result.tarotAspect.card.name}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed italic">
                    "{result.tarotAspect.interpretation}"
                  </p>
                </div>
              )}
            </div>

            {/* Introduction */}
            <div className="bg-white/5 backdrop-blur-md border border-white/5 rounded-3xl p-8 md:p-12 text-center relative overflow-hidden">
              <div className="absolute top-4 right-4 flex items-center gap-3">
                <button
                  onClick={handleFullAudioAnalysis}
                  disabled={isGeneratingFullAudio}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all bg-amber-500/10 text-amber-500 border border-amber-500/30 hover:bg-amber-500 hover:text-black"
                >
                  {isGeneratingFullAudio ? (
                    <Loader2 className="animate-spin" size={16} />
                  ) : (
                    <Download size={16} />
                  )}
                  {isGeneratingFullAudio ? 'Считывание...' : 'Скачать Полный Аудио Разбор'}
                </button>
                <button
                  onClick={() => {
                    if (!result) return;
                    const textToSpeak = `
                      ${result.introduction}. 
                      Энергия вашего союза: ${result.matrixCompatibility.description}. 
                      Астрологическая синергия: ${result.astrologySynergy.description}. 
                      ${result.tarotAspect ? `Карта единства: ${result.tarotAspect.card.name}. ${result.tarotAspect.interpretation}.` : ''}
                      ${result.sections.map(s => `${s.title}: ${s.content}`).join('. ')}
                      Совет от Чубук: ${result.advice}
                    `;
                    handleDownloadAudio(textToSpeak, 'full');
                  }}
                  className="p-2 rounded-lg bg-white/5 text-slate-400 hover:bg-white/10 border border-white/10 transition-all"
                  title="Скачать краткое аудио"
                >
                  {loadingId === 'dl_full' ? <Loader2 className="animate-spin" size={18} /> : <Download size={18} />}
                </button>
                <button
                  onClick={playInterpretation}
                  disabled={isAudioLoading}
                  className={`p-2 rounded-lg transition-all ${
                    isPlaying 
                      ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/20' 
                      : 'bg-white/5 text-slate-400 hover:bg-white/10 border border-white/10'
                  } disabled:opacity-50`}
                  title={isPlaying ? "Остановить" : "Слушать анализ союза"}
                >
                  {isAudioLoading ? (
                    <Loader2 className="animate-spin" size={18} />
                  ) : isPlaying ? (
                    <VolumeX size={18} />
                  ) : (
                    <Volume2 size={18} />
                  )}
                </button>
                <select
                  value={selectedVoice}
                  onChange={(e) => { stopAudio(); setSelectedVoice(e.target.value); }}
                  className="bg-black/40 border border-white/10 rounded-lg py-1 px-2 text-[10px] text-amber-500 focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  {VOICE_OPTIONS.map(v => (
                    <option key={v.name} value={v.name}>{v.label}</option>
                  ))}
                </select>
              </div>
              
              {audioError && (
                <div className="absolute top-14 right-4 text-[10px] text-amber-500 animate-pulse">
                  {audioError}
                </div>
              )}

              <p className="text-xl md:text-2xl font-serif text-amber-100 leading-relaxed italic">
                {result.introduction}
              </p>
            </div>

            {/* Detailed Sections */}
            <div className="grid md:grid-cols-3 gap-8">
              {result.sections.map((section, idx) => (
                <div key={idx} className="bg-black/40 backdrop-blur-xl border border-white/5 rounded-3xl p-8 space-y-4 hover:border-white/10 transition-colors relative group">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-amber-500">
                      {idx === 0 ? <Heart size={24} /> : idx === 1 ? <Shield size={24} /> : <Zap size={24} />}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleDownloadAudio(section.content, `section_${idx}`)}
                        className="p-2 rounded-lg bg-white/5 text-slate-400 hover:bg-white/10 opacity-0 group-hover:opacity-100 transition-all"
                        title="Скачать аудио"
                      >
                        {loadingId === `dl_section_${idx}` ? <Loader2 className="animate-spin" size={14} /> : <Download size={14} />}
                      </button>
                      <button
                        onClick={() => playAudio(section.content, `comp_section_${idx}`, selectedVoice)}
                        className={`p-2 rounded-lg transition-all ${
                          playingId === `comp_section_${idx}` 
                            ? 'bg-amber-500 text-black' 
                            : 'bg-white/5 text-slate-400 hover:bg-white/10 opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        {loadingId === `comp_section_${idx}` ? <Loader2 className="animate-spin" size={14} /> : playingId === `comp_section_${idx}` ? <VolumeX size={14} /> : <Volume2 size={14} />}
                      </button>
                    </div>
                  </div>
                  <h4 className="text-lg font-serif text-white">{section.title}</h4>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    {section.content}
                  </p>
                </div>
              ))}
            </div>

            {/* Advice */}
            <div className="bg-gradient-to-r from-amber-600/20 to-pink-600/20 backdrop-blur-xl border border-white/10 rounded-3xl p-8 md:p-12 text-center space-y-6 relative group">
              <div className="absolute top-4 right-4 flex items-center gap-2">
                <button
                  onClick={() => handleDownloadAudio(result.advice, 'advice')}
                  className="p-2 rounded-lg bg-white/5 text-slate-400 hover:bg-white/10 opacity-0 group-hover:opacity-100 transition-all"
                  title="Скачать аудио"
                >
                  {loadingId === 'dl_advice' ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
                </button>
                <button
                  onClick={() => playAudio(result.advice, 'advice', selectedVoice)}
                  className={`p-2 rounded-lg transition-all ${
                    playingId === 'advice' 
                      ? 'bg-amber-500 text-black' 
                      : 'bg-white/5 text-slate-400 hover:bg-white/10 opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {loadingId === 'advice' ? <Loader2 className="animate-spin" size={16} /> : playingId === 'advice' ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
              </div>
              <div className="flex justify-center">
                <div className="p-4 rounded-full bg-white/5 text-amber-500">
                  <MessageCircle size={32} />
                </div>
              </div>
              <h3 className="text-2xl font-serif text-white">Совет от Chubuk</h3>
              <p className="text-lg text-slate-300 max-w-3xl mx-auto leading-relaxed">
                {result.advice}
              </p>
              <button 
                onClick={() => onSave(result)}
                className="mt-8 text-amber-500 hover:text-amber-400 text-sm font-bold uppercase tracking-widest transition-colors mr-8"
              >
                Сохранить результат
              </button>
              <button 
                onClick={() => setResult(null)}
                className="mt-8 text-amber-500/40 hover:text-amber-400 text-sm font-bold uppercase tracking-widest transition-colors"
              >
                Рассчитать другого партнера
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CompatibilitySection;

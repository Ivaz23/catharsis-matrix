import React, { useState, useEffect } from 'react';
import { TarotCard, TarotReading, UserInput, MatrixNumbers } from '../types';
import { generateTarotReading, FULL_TAROT_DECK, MAJOR_ARCANA, generateTarotAtmosphere, VOICE_OPTIONS } from '../services/geminiService';
import { useGlobalAudio } from '../src/hooks/useGlobalAudio';
import { Volume2, VolumeX, Loader2, Download } from 'lucide-react';
import { downloadAudioForCalculation } from '../services/exportUtils';

interface TarotSectionProps {
  userInput: UserInput | null;
  matrix: MatrixNumbers | null;
  onSave: (reading: TarotReading) => void;
}

const TarotSection: React.FC<TarotSectionProps> = ({ userInput, matrix, onSave }) => {
  const [reading, setReading] = useState<TarotReading | null>(null);
  const [isLaying, setIsLaying] = useState(false);
  const [selectedSpread, setSelectedSpread] = useState<'day' | 'trinity'>('day');
  const [drawnCards, setDrawnCards] = useState<TarotCard[]>([]);
  const [atmosphereImg, setAtmosphereImg] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [selectedVoice, setSelectedVoice] = useState(VOICE_OPTIONS[0].name);

  const { playingId, loadingId, setLoadingId, playAudio, stopAudio, error: audioError } = useGlobalAudio();
  const count = selectedSpread === 'day' ? 1 : 3;

  useEffect(() => {
    const fetchAtmosphere = async () => {
      const img = await generateTarotAtmosphere(userInput, matrix);
      if (img) setAtmosphereImg(img);
    };
    fetchAtmosphere();
    return () => stopAudio();
  }, [userInput, matrix]);

  const handleDrawCard = async () => {
    if (drawnCards.length >= count || isLaying) return;
    
    const randomIndex = Math.floor(Math.random() * FULL_TAROT_DECK.length);
    const newCard: TarotCard = { 
      id: drawnCards.length, 
      name: FULL_TAROT_DECK[randomIndex],
      meaning: '...' 
    };
    
    const newDrawnCards = [...drawnCards, newCard];
    setDrawnCards(newDrawnCards);

    if (newDrawnCards.length === count) {
      setIsLaying(true);
      try {
        const result = await generateTarotReading(newDrawnCards, question, { userInput, matrix });
        setReading(result);
        if (onSave) onSave(result);
      } catch (error) {
        console.error(error);
      } finally {
        setIsLaying(false);
      }
    }
  };

  const resetReading = () => {
    stopAudio();
    setReading(null);
    setDrawnCards([]);
    setQuestion('');
  };

  const handleDownloadAudio = async (text: string, title: string) => {
    const dlId = `dl_${title}`;
    setLoadingId(dlId);
    try {
      await downloadAudioForCalculation(text, `tarot_${title}`);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingId(null);
    }
  };

  const playInterpretation = async () => {
    if (!reading) return;
    const cardsText = reading.cards.map(c => c.name).join(', ');
    const timeFrameText = reading.timeFrame ? `Сроки реализации: ${reading.timeFrame}.` : "";
    const textToSpeak = `Арканы раскрыты: ${cardsText}. ${reading.interpretation}. ${timeFrameText} Совет свыше: ${reading.advice}`;
    playAudio(textToSpeak, 'tarot', selectedVoice);
  };

  const isPlaying = playingId === 'tarot';
  const isAudioLoading = loadingId === 'tarot';

  return (
    <section className="relative w-full max-w-5xl mx-auto py-20 px-4 rounded-[3rem] overflow-hidden shadow-2xl">
      <div className="absolute inset-0 z-0">
        {atmosphereImg ? (
          <div className="absolute inset-0 bg-cover bg-center opacity-40" style={{ backgroundImage: `url(${atmosphereImg})` }}></div>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-b from-indigo-900/20 to-black opacity-60"></div>
        )}
        <div className="absolute inset-0 bg-black/60 backdrop-blur-md"></div>
      </div>

      <div className="relative z-10">
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-6xl font-serif text-amber-100 mb-6">Священное Таро</h2>
          <input 
            type="text"
            placeholder="Ваш вопрос..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="w-full max-w-lg bg-black/40 border-2 border-amber-500/20 rounded-2xl px-6 py-4 text-amber-100 text-center mb-10"
          />

          <div className="flex justify-center gap-4 mb-10">
            <button onClick={() => { setSelectedSpread('day'); resetReading(); }} className={`px-8 py-3 rounded-xl ${selectedSpread === 'day' ? 'bg-amber-500 text-black' : 'text-slate-400'}`}>Карта Дня</button>
            <button onClick={() => { setSelectedSpread('trinity'); resetReading(); }} className={`px-8 py-3 rounded-xl ${selectedSpread === 'trinity' ? 'bg-amber-500 text-black' : 'text-slate-400'}`}>Триединство</button>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-10 min-h-[350px] items-center mb-12">
          {isLaying ? (
             <div className="text-amber-500 font-serif animate-pulse">Сонастройка с потоком...</div>
          ) : reading ? (
            reading.cards.map((card, idx) => (
              <div key={idx} className="w-52 h-80 bg-gradient-to-br from-[#0c0a1a] via-[#1a162e] to-black rounded-2xl border-2 border-amber-500/50 flex flex-col items-center justify-center p-6 shadow-2xl">
                <h3 className="text-xl font-serif text-amber-100 text-center">{card.name}</h3>
              </div>
            ))
          ) : (
            <button 
              onClick={handleDrawCard}
              className="relative w-52 h-80 bg-gradient-to-br from-slate-950 to-black rounded-2xl border-2 border-dashed border-amber-500/30 flex flex-col items-center justify-center gap-6 hover:border-amber-500 transition-all"
            >
              <span className="text-amber-500 font-serif text-4xl">†</span>
              <span className="text-[10px] uppercase tracking-[0.4em] font-bold text-slate-500">
                {drawnCards.length} / {count} вытянуто
              </span>
            </button>
          )}
        </div>

        {reading && (
          <div className="bg-black/60 backdrop-blur-xl p-8 rounded-3xl border border-amber-500/20 text-left">
            <div className="flex items-center justify-between mb-6">
               <button onClick={playInterpretation} className="flex items-center gap-2 bg-amber-500 text-black px-6 py-3 rounded-full font-bold">
                 {isAudioLoading ? <Loader2 className="animate-spin" /> : isPlaying ? <VolumeX /> : <Volume2 />}
                 {isPlaying ? 'Стоп' : 'Слушать'}
               </button>
               <select value={selectedVoice} onChange={(e) => setSelectedVoice(e.target.value)} className="bg-black/40 text-amber-200 p-2 rounded-lg">
                 {VOICE_OPTIONS.map(v => <option key={v.name} value={v.name}>{v.label}</option>)}
               </select>
            </div>
            
            <h3 className="text-2xl font-serif text-amber-100 mb-4">Анализ карт:</h3>
            {reading.cardAnalyses.map((ca, i) => (
              <div key={i} className="mb-4 flex items-start justify-between">
                <div><strong className="text-amber-400">{ca.cardName}:</strong> {ca.analysis}</div>
                <button onClick={() => handleDownloadAudio(ca.analysis, `card_${i}`)} className="ml-4 p-2 rounded-full bg-white/5 text-slate-400 hover:bg-white/10" title="Скачать аудио">
                  {loadingId === `dl_card_${i}` ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
                </button>
              </div>
            ))}

            <h3 className="text-2xl font-serif text-amber-100 mt-8 mb-4">Взаимодействие карт:</h3>
            <p className="text-slate-200 mb-6">{reading.interactionAnalysis}</p>

            <h3 className="text-2xl font-serif text-amber-100 mt-8 mb-4">Итог:</h3>
            <div className="flex items-start justify-between">
              <p className="text-xl text-slate-200 mb-6">{reading.interpretation}</p>
              <button onClick={() => handleDownloadAudio(reading.interpretation, 'interpretation')} className="ml-4 p-2 rounded-full bg-white/5 text-slate-400 hover:bg-white/10" title="Скачать аудио">
                {loadingId === 'dl_interpretation' ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
              </button>
            </div>
            <div className="flex items-start justify-between">
              <p className="text-amber-400 italic font-bold">"{reading.advice}"</p>
              <button onClick={() => handleDownloadAudio(reading.advice, 'advice')} className="ml-4 p-2 rounded-full bg-white/5 text-slate-400 hover:bg-white/10" title="Скачать аудио">
                {loadingId === 'dl_advice' ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
              </button>
            </div>

            <div className="mt-8 pt-8 border-t border-amber-500/20 text-center">
              <button 
                onClick={() => {
                  const fullText = `Расклад: ${reading.cards.map(c => c.name).join(', ')}. Анализ карт: ${reading.cardAnalyses.map(ca => `${ca.cardName}: ${ca.analysis}`).join('. ')}. Взаимодействие: ${reading.interactionAnalysis}. Итог: ${reading.interpretation}. Совет: ${reading.advice}`;
                  handleDownloadAudio(fullText, 'full_reading');
                }}
                className="flex items-center gap-2 bg-amber-500/20 text-amber-500 px-8 py-4 rounded-full font-bold hover:bg-amber-500 hover:text-black transition-all"
              >
                {loadingId === 'dl_full_reading' ? <Loader2 className="animate-spin" size={20} /> : <Download size={20} />}
                Скачать полный разбор
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default TarotSection;

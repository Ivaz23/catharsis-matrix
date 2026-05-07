import React, { useState } from 'react';
import { HoraryResult } from '../types';
import { generateHoraryAstrologyAnalysis, getSpeech, VOICE_OPTIONS } from '../services/geminiService';
import { Sparkles, Volume2, VolumeX, Loader2, Send } from 'lucide-react';
import { useGlobalAudio } from '../src/hooks/useGlobalAudio';

const HoraryAstrologySection: React.FC = () => {
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<HoraryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState(VOICE_OPTIONS[0].name);

  const { playingId, loadingId, playAudio, stopAudio } = useGlobalAudio();

  const handleAsk = async () => {
    if (!question.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await generateHoraryAstrologyAnalysis(question);
      setResult(res);
    } catch (err) {
      console.error("Horary analysis failed", err);
    } finally {
      setLoading(false);
    }
  };

  const playInterpretation = async () => {
    if (!result) return;
    
    const textToSpeak = `
      Вопрос: ${result.question}. 
      Интерпретация: ${result.interpretation}. 
      Совет: ${result.advice}. 
      Сроки: ${result.timeFrame || 'Не определено'}.
    `;
    
    playAudio(textToSpeak, 'horary', selectedVoice);
  };

  const isPlaying = playingId === 'horary';
  const isAudioLoading = loadingId === 'horary';

  return (
    <div className="card-3d p-10 space-y-8 animate-fade-in">
      <h3 className="text-3xl font-serif text-mystic-gold flex items-center gap-4">
        <Sparkles className="text-mystic-gold" size={24} />
        Хорарная Астрология
      </h3>
      
      <div className="space-y-4">
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Задайте свой вопрос..."
          className="w-full p-4 rounded-2xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-mystic-gold"
          rows={3}
        />
        <button
          onClick={handleAsk}
          disabled={loading || !question.trim()}
          className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-mystic-gold text-black font-bold hover:bg-mystic-gold/90 transition-all disabled:opacity-50"
        >
          {loading ? <Loader2 className="animate-spin" size={20} /> : <Send size={20} />}
          Получить ответ
        </button>
      </div>

      {result && (
        <div className="space-y-6 pt-6 border-t border-white/10">
          <div className="space-y-2">
            <h4 className="text-xl font-serif text-white">Интерпретация</h4>
            <p className="text-slate-300 leading-relaxed">{result.interpretation}</p>
          </div>
          <div className="space-y-2">
            <h4 className="text-xl font-serif text-white">Совет</h4>
            <p className="text-slate-300 leading-relaxed">{result.advice}</p>
          </div>
          <div className="space-y-2">
            <h4 className="text-xl font-serif text-white">Сроки</h4>
            <p className="text-mystic-gold font-bold">{result.timeFrame}</p>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={playInterpretation}
              disabled={isAudioLoading}
              className={`flex items-center gap-3 px-6 py-3 rounded-2xl transition-all ${
                isPlaying 
                  ? 'bg-mystic-gold text-black' 
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              {isAudioLoading ? <Loader2 className="animate-spin" size={20} /> : isPlaying ? <VolumeX size={20} /> : <Volume2 size={20} />}
              {isPlaying ? 'Остановить' : 'Слушать'}
            </button>
            <select
              value={selectedVoice}
              onChange={(e) => { stopAudio(); setSelectedVoice(e.target.value); }}
              className="bg-black/40 border border-white/10 rounded-lg py-2 px-4 text-sm text-mystic-gold focus:outline-none focus:border-mystic-gold cursor-pointer"
            >
              {VOICE_OPTIONS.map(v => (
                <option key={v.name} value={v.name}>{v.label}</option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
};

export default HoraryAstrologySection;
